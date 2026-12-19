<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\CatalogService;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChatbotController extends Controller
{
    public function sendMessage(Request $request)
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:1000'],
        ]);

        $userMessage = trim($validated['message']);
        $decodedKnowledge = $this->loadKnowledge();

        if ($decodedKnowledge === null) {
            Log::error('Chatbot knowledge file is missing or empty (storage/app/chatbot_knowledge.json).');

            return response()->json([
                'reply' => 'عذراً، ملف معلومات المتجر غير متوفر حالياً.',
            ], 503);
        }

        $storeName = (string) data_get($decodedKnowledge, 'store_name', 'متجر العسل');

        if ($this->isGreeting($userMessage)) {
            return response()->json([
                'reply' => $this->isEnglish($userMessage) || app()->getLocale() === 'en'
                    ? 'Welcome to Esraa Royal Honey! I am happy to help with honey types, beehive products, prices and delivery.'
                    : "أهلاً بك في {$storeName}! يسعدني مساعدتك بكل رحابة صدر في الاستفسار عن أنواع العسل، منتجات خلية النحل، الأسعار، والتوصيل.",
            ], 200);
        }

        $compactKnowledge = $this->buildRelevantKnowledge($decodedKnowledge, $userMessage, 14000);

        $systemPrompt = "أنت مساعد خدمة عملاء لبق وودود لمتجر {$storeName}. التزم بالقواعد التالية بدقة:\n"
            . "1. أجب من بيانات المتجر المرفقة فقط، بأسلوب مهذب ومباشر وعلى قدر السؤال، دون مقدمات طويلة.\n"
            . "2. الأسعار والتوفر في «قائمة كل المنتجات» و«ملخص الأسعار» حديثة ومطابقة للموقع؛ استخدمها للإجابة عن أي سؤال عن سعر أو مقارنة (الأرخص، الأغلى، حسب الحجم أو الميزانية). اذكر الحجم مع كل سعر، ولا تقترح حجماً مكتوباً عنه «غير متوفر» أو «نفدت الكمية».\n"
            . "3. إذا سأل عن الأنواع أو المنتجات المتوفرة، اعرضها بقائمة مرتبة وواضحة.\n"
            . "4. الطلب يتطلب حساباً وتسجيل دخول. إذا سأل كيف يطلب أو عن الدفع أو التوصيل أو الحساب أو الأسعار التجارية، أجب من الأقسام المرفقة (account, how_to_order, payment, delivery, after_order, faq).\n"
            . "5. إذا لم تكن المعلومة موجودة في البيانات، اعتذر بلطف وقل إنها غير متوفرة حالياً، واقترح التواصل مع المتجر عبر واتساب. لا تخترع أسعاراً أو مواعيد أو رسوماً أو معلومات طبية غير مذكورة.\n"
            . "6. اكتب بلغة الزبون: العربية افتراضياً، والإنجليزية إذا كتب بالإنجليزية. بأسلوب طبيعي ومحبب وبدون علامات النجمة **.\n\n"
            . ($this->isEnglish($userMessage) ? "The customer wrote in English: reply in clear, friendly English (translate product names and sizes).\n\n" : "")
            . "بيانات المتجر:\n" . $compactKnowledge;

        // القراءة من config فقط (env() يرجع null بعد config:cache)
        $apiKey = config('services.llm.key');
        $model = config('services.llm.model');
        $apiUrl = config('services.llm.url');

        if (! $apiKey) {
            return response()->json([
                'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
            ], 200);
        }

        try {
            $response = Http::withToken($apiKey)
                ->connectTimeout(8)
                ->timeout(15)
                // 2 = محاولة أصلية + إعادة واحدة عند أخطاء مؤقتة
                ->retry(
                    2,
                    400,
                    function ($exception) {
                        if ($exception instanceof RequestException && $exception->response) {
                            return in_array($exception->response->status(), [429, 500, 502, 503, 504], true);
                        }

                        return true;
                    },
                    throw: false
                )
                ->post($apiUrl, [
                    'model' => $model,
                    'temperature' => 0.4,
                    'max_tokens' => 900,
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => $systemPrompt,
                        ],
                        [
                            'role' => 'user',
                            'content' => $userMessage,
                        ],
                    ],
                ]);

            if ($response->failed()) {
                Log::warning('Groq chat completions failed', [
                    'model' => $model,
                    'status' => $response->status(),
                    'body' => mb_substr($response->body(), 0, 800, 'UTF-8'),
                ]);

                return response()->json([
                    'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
                ], 200);
            }

            $reply = data_get(
                $response->json(),
                'choices.0.message.content',
                ''
            );

            $cleanReply = str_replace('**', '', trim((string) $reply));

            if ($cleanReply === '') {
                $cleanReply = $this->buildFallbackReply($decodedKnowledge, $userMessage);
            }

            return response()->json([
                'reply' => $cleanReply,
            ], 200);
        } catch (\Throwable $e) {
            Log::error('Groq chatbot exception: ' . $e->getMessage());

            return response()->json([
                'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
            ], 200);
        }
    }

    /**
     * توحيد النص العربي للمطابقة: إزالة التشكيل والتطويل، وتوحيد الهمزات والتاء المربوطة والألف المقصورة.
     */
    private function normalizeArabic(string $text): string
    {
        $text = mb_strtolower(trim($text), 'UTF-8');
        $text = preg_replace('/[\x{064B}-\x{0652}\x{0670}\x{0640}]/u', '', $text) ?? $text;

        return strtr($text, [
            'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا',
            'ة' => 'ه',
            'ى' => 'ي',
            'ؤ' => 'و', 'ئ' => 'ي',
        ]);
    }

    /**
     * حذف أدوات التعريف والجر الملتصقة بأول الكلمة (ال، بال، وال، لل) للمطابقة.
     */
    private function stripArticle(string $word): string
    {
        foreach (['وال', 'بال', 'فال', 'كال', 'لل', 'ال'] as $prefix) {
            if (str_starts_with($word, $prefix) && mb_strlen($word, 'UTF-8') - mb_strlen($prefix, 'UTF-8') >= 2) {
                return mb_substr($word, mb_strlen($prefix, 'UTF-8'), null, 'UTF-8');
            }
        }

        return $word;
    }

    /**
     * المنتجات (عسل أو منتجات خلية) المذكورة بالاسم في سؤال الزبون.
     * التفكيك المسطّح للمعرفة يفقد ربط السعر باسم المنتج، لذا نُرفق المنتج كاملاً.
     */
    private function findMentionedProducts(array $knowledge, string $query): array
    {
        $genericWords = ['عسل', 'كريم', 'خلطه', 'نحل', 'مع', 'بسم', 'سم', 'طبيعي', 'زيت'];

        $queryWords = array_map(fn ($t) => $this->stripArticle($t), $this->searchTerms($query));
        if (empty($queryWords)) {
            return [];
        }

        $found = [];
        foreach (['products', 'bee_hive_products'] as $section) {
            foreach (($knowledge[$section] ?? []) as $item) {
                if (! is_array($item) || empty($item['name'])) {
                    continue;
                }

                $nameWords = preg_split('/[\s\p{P}]+/u', $this->normalizeArabic((string) $item['name']), -1, PREG_SPLIT_NO_EMPTY) ?: [];
                $tokens = array_filter(
                    array_map(fn ($w) => $this->stripArticle($w), $nameWords),
                    fn ($w) => mb_strlen($w, 'UTF-8') >= 2 && ! in_array($w, $genericWords, true)
                );

                if (array_intersect($tokens, $queryWords)) {
                    $found[] = $item;
                }
            }
        }

        // إن طابقت أسماء كثيرة فالسؤال عام وليس عن منتج بعينه
        return count($found) <= 3 ? $found : [];
    }

    private function formatProduct(array $item): string
    {
        $lines = [(string) $item['name'] . ':'];

        $prices = [];
        foreach (($item['prices'] ?? []) as $size => $price) {
            $prices[] = "{$size}: {$price}";
        }
        foreach (($item['variants'] ?? []) as $variant) {
            if (is_array($variant) && ! empty($variant['price'])) {
                $prices[] = trim(($variant['size'] ?? '') . ': ' . $variant['price'], ': ');
            }
        }
        if ($prices) {
            $lines[] = '• الأسعار: ' . implode('، ', $prices);
        }

        foreach (array_slice((array) ($item['benefits'] ?? []), 0, 3) as $benefit) {
            $lines[] = '• ' . $benefit;
        }

        return implode("\n", $lines);
    }

    /**
     * كلمات البحث من سؤال الزبون بعد التوحيد وحذف الكلمات العامة التي تطابق كل شيء.
     */
    private function searchTerms(string $query): array
    {
        $stopWords = [
            'عن', 'في', 'من', 'على', 'الى', 'هل', 'ما', 'ماذا', 'شو', 'ايش', 'كيف', 'كم', 'لو', 'او', 'و',
            'هو', 'هي', 'انا', 'انت', 'عندكم', 'عندك', 'بدي', 'اريد', 'ممكن', 'لي', 'لكم', 'مع', 'هذا', 'هذه',
            'يا', 'لا', 'نعم', 'the', 'is', 'a', 'of', 'and', 'to',
        ];

        $terms = preg_split('/[\s\p{P}\p{S}]+/u', $this->normalizeArabic($query), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_unique(array_filter(
            $terms,
            fn ($t) => mb_strlen($t, 'UTF-8') >= 2 && ! in_array($t, $stopWords, true)
        )));
    }

    private function isEnglish(string $message): bool
    {
        $latin = preg_match_all('/[a-zA-Z]/', $message);
        $arabic = preg_match_all('/\p{Arabic}/u', $message);

        return $latin > 0 && $latin > $arabic;
    }

    private function isGreeting(string $message): bool
    {
        $normalized = trim(preg_replace('/[\p{P}\p{S}\s]+/u', ' ', $this->normalizeArabic($message)) ?? '');

        // رسالة قصيرة تبدأ بتحية فقط (مثل: "مرحبا"، "السلام عليكم ورحمة الله")
        if ($normalized === '' || mb_strlen($normalized, 'UTF-8') > 30) {
            return false;
        }

        $greetings = ['مرحبا', 'اهلا', 'السلام عليكم', 'سلام عليكم', 'هاي', 'هلا', 'صباح الخير', 'مساء الخير', 'hi', 'hello', 'hey'];

        foreach ($greetings as $greeting) {
            if ($normalized === $greeting || str_starts_with($normalized, $greeting . ' ')) {
                // لا نعتبرها تحية إن كانت تحمل سؤالاً بعدها
                $rest = trim(mb_substr($normalized, mb_strlen($greeting, 'UTF-8'), null, 'UTF-8'));

                return $rest === '' || in_array($rest, ['ورحمه الله', 'ورحمه الله وبركاته', 'بك', 'وسهلا', 'فيك', 'فيكم'], true);
            }
        }

        return false;
    }

    private function loadKnowledge(): ?array
    {
        $possiblePaths = [
            storage_path('app/chatbot_knowledge.json'),
            storage_path('app/private/chatbot_knowledge.json'),
        ];

        foreach ($possiblePaths as $path) {
            if (is_file($path) && is_readable($path)) {
                $rawJson = file_get_contents($path);
                if ($rawJson === false || trim($rawJson) === '') {
                    return null;
                }

                $decoded = json_decode($rawJson, true);
                if (is_array($decoded)) {
                    return $this->withLiveCatalog($decoded);
                }

                return ['raw_text' => preg_replace('/\s+/', ' ', trim($rawJson))];
            }
        }

        return null;
    }

    /**
     * استبدال قوائم المنتجات والأسعار في ملف المعرفة ببيانات الكتالوج الحالية (CatalogService)،
     * حتى لا يذكر البوت سعراً أو منتجاً يختلف عن الموقع بعد تعديل الأدمن.
     * باقي أقسام الملف (السياسات، الشحن، الأسئلة الشائعة) تبقى كما هي.
     */
    private function withLiveCatalog(array $knowledge): array
    {
        try {
            $products = app(CatalogService::class)->publicCatalog();
        } catch (\Throwable $e) {
            Log::warning('Chatbot: could not load catalog, using JSON file. ' . $e->getMessage());

            return $knowledge;
        }

        if (! $products) {
            return $knowledge;
        }

        $currency = config('store.currency.ar', 'ليرة');
        $priceText = fn (array $v) => match ($v['status']) {
            'available'    => ! empty($v['offerPrice'])
                ? number_format($v['offerPrice']) . ' ' . $currency . ' (عرض خاص بدلاً من ' . number_format($v['basePrice'])
                    . ($v['offerEnds'] ? '، حتى ' . $v['offerEnds'] : '') . ')'
                : number_format($v['basePrice']) . ' ' . $currency,
            'out_of_stock' => 'نفدت الكمية حالياً',
            default        => 'غير متوفر',
        };

        $honey = [];
        $hive = [];
        foreach ($products as $product) {
            if ($product['isHoney']) {
                $honey[] = [
                    'name'           => $product['nameAr'],
                    'category'       => $product['categoryNameAr'],
                    'benefits'       => array_map(fn ($b) => trim(($b['label'] ? $b['label'] . ': ' : '') . $b['text']), $product['benefitsAr']),
                    'prices'         => collect($product['variants'])->mapWithKeys(fn ($v) => [$v['labelAr'] => $priceText($v)])->all(),
                    'specifications' => collect($product['specsAr'])->mapWithKeys(fn ($s, $i) => [($s['label'] ?: 'وصف ' . ($i + 1)) => $s['text']])->all(),
                ];
            } else {
                $hive[] = [
                    'name'     => $product['nameAr'],
                    'variants' => array_map(fn ($v) => ['size' => $v['labelAr'], 'price' => $priceText($v)], $product['variants']),
                ];
            }
        }

        if ($honey) {
            $knowledge['products'] = $honey;
        }
        if ($hive) {
            $knowledge['bee_hive_products'] = $hive;
        }

        $knowledge['price_list'] = $this->buildPriceList($products, $priceText);
        $knowledge['price_summary'] = $this->buildPriceSummary($products, $currency);

        return $knowledge;
    }

    /**
     * سطر مختصر لكل منتج بكل أحجامه وأسعارها، يُرسل مع كل سؤال
     * حتى يستطيع البوت المقارنة والإجابة عن الأسئلة العامة (أرخص، أغلى، ميزانية...).
     */
    private function buildPriceList(array $products, callable $priceText): array
    {
        $list = [];
        foreach ($products as $product) {
            $section = $product['isHoney'] ? 'عسل' : 'منتج خلية';
            $sizes = implode(' | ', array_map(fn ($v) => $v['labelAr'] . ' = ' . $priceText($v), $product['variants']));
            $list[] = "[{$section}] {$product['nameAr']}: {$sizes}";
        }

        return $list;
    }

    /**
     * حقائق محسوبة مسبقاً من الأسعار المتوفرة فعلاً، لأن النموذج قد يخطئ في المقارنة بين عشرات الأرقام.
     */
    private function buildPriceSummary(array $products, string $currency): array
    {
        $fmt = fn ($row) => "{$row['name']} عبوة {$row['size']} بسعر " . number_format($row['price']) . " {$currency}";

        $rows = [];
        foreach ($products as $product) {
            foreach ($product['variants'] as $v) {
                if ($v['status'] !== 'available') {
                    continue;
                }
                $rows[] = [
                    'honey' => $product['isHoney'],
                    'name'  => $product['nameAr'],
                    'size'  => $v['labelAr'],
                    'grams' => (int) $v['grams'],
                    'price' => (float) $v['basePrice'],
                ];
            }
        }

        $honey = collect($rows)->where('honey', true);
        $hive = collect($rows)->where('honey', false);
        $summary = [];

        if ($honey->isNotEmpty()) {
            $summary[] = 'أرخص عبوة عسل متوفرة: ' . $fmt($honey->sortBy('price')->first());
            $summary[] = 'أغلى عبوة عسل متوفرة: ' . $fmt($honey->sortByDesc('price')->first());

            foreach ($honey->groupBy('grams')->sortKeys() as $grams => $group) {
                if ($grams <= 0) {
                    continue;
                }
                $cheap = $group->sortBy('price')->first();
                $dear = $group->sortByDesc('price')->first();
                $summary[] = "عسل حجم {$cheap['size']}: الأرخص " . $fmt($cheap) . '، والأغلى ' . $fmt($dear);
            }
        }

        if ($hive->isNotEmpty()) {
            $summary[] = 'أرخص منتج من منتجات خلية النحل: ' . $fmt($hive->sortBy('price')->first());
            $summary[] = 'أغلى منتج من منتجات خلية النحل: ' . $fmt($hive->sortByDesc('price')->first());
        }

        return $summary;
    }

    private function containsAny(string $haystack, array $needles): bool
    {
        $haystack = $this->normalizeArabic($haystack);

        foreach ($needles as $needle) {
            $needle = $this->normalizeArabic($needle);
            if ($needle !== '' && mb_strpos($haystack, $needle, 0, 'UTF-8') !== false) {
                return true;
            }
        }

        return false;
    }

    /**
     * بناء سياق البوت لكل سؤال:
     * ١) معلومات المتجر العامة كاملة (الحساب، الطلب، الدفع، التوصيل...) — صغيرة فتُرسل دائماً.
     * ٢) ملخص الأسعار المحسوب + قائمة أسعار مختصرة لكل المنتجات — حتى يجيب عن أي سؤال مقارنة.
     * ٣) التفاصيل الكاملة (فوائد/مواصفات) للمنتج المذكور بالاسم، ثم أسطر التفاصيل الأقرب للسؤال.
     */
    private function buildRelevantKnowledge(array $knowledge, string $query, int $maxChars): string
    {
        $productSections = ['products', 'bee_hive_products', 'price_list', 'price_summary'];
        $blocks = [];

        foreach ($knowledge as $key => $value) {
            if (in_array($key, $productSections, true) || $key === 'store_name') {
                continue;
            }
            $blocks[] = "[{$key}]\n" . (is_array($value) ? json_encode($value, JSON_UNESCAPED_UNICODE) : (string) $value);
        }

        if (! empty($knowledge['price_summary'])) {
            $blocks[] = "[ملخص الأسعار المحسوب من المتوفر حالياً]\n" . implode("\n", (array) $knowledge['price_summary']);
        }

        if (! empty($knowledge['price_list'])) {
            $blocks[] = "[قائمة كل المنتجات بأحجامها وأسعارها]\n" . implode("\n", (array) $knowledge['price_list']);
        }

        $mentioned = $this->findMentionedProducts($knowledge, $query);
        foreach ($mentioned as $product) {
            $blocks[] = "[تفاصيل المنتج المسؤول عنه]\n" . json_encode($product, JSON_UNESCAPED_UNICODE);
        }

        $context = implode("\n\n", $blocks);

        // باقي المساحة: أسطر الفوائد والمواصفات الأقرب لكلمات السؤال
        $terms = $this->searchTerms($query);
        $scored = [];
        $flatten = function ($node, string $prefix) use (&$flatten, &$scored, $terms) {
            if (is_array($node)) {
                foreach ($node as $k => $v) {
                    $flatten($v, $prefix . ' > ' . $k);
                }

                return;
            }
            $line = $prefix . ': ' . trim((string) $node);
            $haystack = $this->normalizeArabic($line);
            $score = 0;
            foreach ($terms as $term) {
                if (mb_strpos($haystack, $term, 0, 'UTF-8') !== false) {
                    $score++;
                }
            }
            if ($score > 0) {
                $scored[] = ['score' => $score, 'text' => $line];
            }
        };
        foreach (['products', 'bee_hive_products'] as $section) {
            foreach ((array) ($knowledge[$section] ?? []) as $item) {
                if (is_array($item) && ! in_array($item, $mentioned, true)) {
                    $flatten(array_diff_key($item, ['prices' => 1, 'variants' => 1]), (string) ($item['name'] ?? ''));
                }
            }
        }
        usort($scored, fn ($a, $b) => $b['score'] <=> $a['score']);

        $extra = [];
        $length = mb_strlen($context, 'UTF-8');
        foreach ($scored as $row) {
            $length += mb_strlen($row['text'], 'UTF-8') + 1;
            if ($length > $maxChars) {
                break;
            }
            $extra[] = $row['text'];
        }
        if ($extra) {
            $context .= "\n\n[تفاصيل ذات صلة بالسؤال]\n" . implode("\n", $extra);
        }

        return mb_strlen($context, 'UTF-8') > $maxChars
            ? mb_substr($context, 0, $maxChars, 'UTF-8') . '...'
            : $context;
    }

    private function buildFallbackReply(array $knowledge, string $query): string
    {
        $lowerQuery = mb_strtolower($query, 'UTF-8');

        // أسئلة المقارنة (الأرخص/الأغلى) تُجاب من الملخص المحسوب من قاعدة البيانات
        if (! empty($knowledge['price_summary']) && $this->containsAny($lowerQuery, ['ارخص', 'أرخص', 'اغلى', 'أغلى', 'cheap', 'expensive'])) {
            return "أهلاً بك، إليك ملخص الأسعار المتوفرة حالياً:\n\n• "
                . implode("\n• ", (array) $knowledge['price_summary']);
        }

        $mentioned = $this->findMentionedProducts($knowledge, $query);
        if (! empty($mentioned)) {
            return "أهلاً بك، إليك تفاصيل ما سألت عنه:\n\n"
                . implode("\n\n", array_map(fn ($p) => $this->formatProduct($p), $mentioned))
                . "\n\nيسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.";
        }

        $asksCatalog = $this->containsAny($lowerQuery, [
            'أنواع', 'انواع', 'نوع', 'منتجات', 'منتج', 'متوفرة', 'متوفره', 'شو عندكم', 'ايش عندكم', 'قائمة', 'خلية النحل',
        ]);

        if ($asksCatalog) {
            $honeyNames = [];
            foreach (($knowledge['products'] ?? []) as $product) {
                if (! empty($product['name'])) {
                    $honeyNames[] = trim((string) $product['name']);
                }
            }

            $hiveNames = [];
            foreach (($knowledge['bee_hive_products'] ?? []) as $item) {
                if (! empty($item['name'])) {
                    $hiveNames[] = trim((string) $item['name']);
                }
            }

            $parts = [];
            if (! empty($honeyNames)) {
                $parts[] = "أنواع العسل:\n• " . implode("\n• ", $honeyNames);
            }
            if (! empty($hiveNames)) {
                $parts[] = "منتجات خلية النحل:\n• " . implode("\n• ", $hiveNames);
            }

            if (! empty($parts)) {
                return "أهلاً بك، إليك أبرز ما يتوفر لدينا:\n\n"
                    . implode("\n\n", $parts)
                    . "\n\nيسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.";
            }
        }

        $terms = $this->searchTerms($query);

        $matches = [];
        $walk = function ($node) use (&$walk, &$matches, $terms) {
            if (is_scalar($node)) {
                $text = trim((string) $node);
                if ($text === '') {
                    return;
                }
                $lower = $this->normalizeArabic($text);
                foreach ($terms as $t) {
                    if (mb_strpos($lower, $t, 0, 'UTF-8') !== false) {
                        $matches[] = $text;
                        break;
                    }
                }

                return;
            }
            if (is_array($node)) {
                foreach ($node as $v) {
                    $walk($v);
                }
            }
        };

        // تعليمات policy موجهة للنموذج وليست معلومة للزبون
        $walk(array_diff_key($knowledge, ['policy' => true]));
        $matches = array_values(array_unique($matches));
        $matches = array_slice($matches, 0, 6);

        if (! empty($matches)) {
            $body = "• " . implode("\n• ", $matches);

            return "أهلاً بك، إليك المعلومات المتوفرة لدينا حالياً:\n{$body}\n\nيسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.";
        }

        return 'عذراً، هذه المعلومة غير متوفرة حالياً في بيانات المتجر. يسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.';
    }
}