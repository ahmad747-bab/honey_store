<?php

namespace App\Http\Controllers;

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
                'reply' => "أهلاً بك في {$storeName}! يسعدني مساعدتك بكل رحابة صدر في الاستفسار عن أنواع العسل، منتجات خلية النحل، الأسعار، والتوصيل.",
            ], 200);
        }

        $compactKnowledge = $this->buildRelevantKnowledge($decodedKnowledge, $userMessage, 4200);

        $systemPrompt = "أنت مساعد خدمة عملاء لبق وودود لمتجر {$storeName}. التزم بالقواعد التالية بدقة:\n"
            . "1. خاطب الزبون بأسلوب مهذب، ودود، ومباشر على قدر سؤاله تماماً من بيانات المتجر المرفقة فقط.\n"
            . "2. كن مختصراً وواضحاً؛ أجب عن المطلوب مباشرة دون مقدمات طويلة أو تفلسف أو شروحات جانبية غير مطلوبة.\n"
            . "3. إذا سأل الزبون عن الأنواع أو المنتجات المتوفرة، اعرض القائمة كاملة بوضوح وترتيب ولباقة من بيانات المتجر.\n"
            . "4. إذا سأل عن التوصيل أو الطلب أو الدفع، أجب بلطف من المعلومات المتوفرة، ووضّح أن المتجر يستقبل الطلبات وتقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصول الطلب.\n"
            . "5. إذا لم تكن المعلومة مذكورة في بيانات المتجر، اعتذر بلباقة ووضوح وأخبره أنها غير متوفرة حالياً في بيانات المتجر دون اختراع أي معلومات أو أسعار أو مواعيد.\n"
            . "6. اكتب باللغة العربية بأسلوب طبيعي ومحبب للزبائن بدون استخدام علامات النجمة **.\n\n"
            . "بيانات المتجر:\n" . $compactKnowledge;

        // القراءة من config فقط (env() يرجع null بعد config:cache)
        $apiKey = config('services.groq.key');
        $model = config('services.groq.model');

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
                ->post('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'temperature' => 0.4,
                    'max_tokens' => 450,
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
                    return $decoded;
                }

                return ['raw_text' => preg_replace('/\s+/', ' ', trim($rawJson))];
            }
        }

        return null;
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

    private function buildRelevantKnowledge(array $knowledge, string $query, int $maxChars): string
    {
        $lowerQuery = mb_strtolower($query, 'UTF-8');

        $asksCatalog = $this->containsAny($lowerQuery, [
            'أنواع', 'انواع', 'نوع', 'منتجات', 'منتج', 'متوفرة', 'متوفره', 'شو عندكم', 'ايش عندكم', 'قائمة', 'خلية النحل',
        ]);

        $asksShipping = $this->containsAny($lowerQuery, [
            'توصيل', 'شحن', 'طلب', 'اطلب', 'أطلب', 'دفع', 'مدة', 'موعد', 'مواعيد', 'كمية', 'كميات',
        ]);

        $priorityLines = [];

        foreach ($this->findMentionedProducts($knowledge, $query) as $product) {
            $priorityLines[] = 'المنتج المسؤول عنه: ' . json_encode($product, JSON_UNESCAPED_UNICODE);
        }

        if ($asksCatalog) {
            $honeyNames = [];
            if (! empty($knowledge['products']) && is_array($knowledge['products'])) {
                foreach ($knowledge['products'] as $product) {
                    if (is_array($product) && ! empty($product['name'])) {
                        $honeyNames[] = trim((string) $product['name']);
                    }
                }
            }
            $honeyNames = array_values(array_unique(array_filter($honeyNames)));
            if (! empty($honeyNames)) {
                $priorityLines[] = 'أنواع العسل الطبيعي (' . count($honeyNames) . '): ' . implode('، ', $honeyNames);
            }

            $hiveNames = [];
            if (! empty($knowledge['bee_hive_products']) && is_array($knowledge['bee_hive_products'])) {
                foreach ($knowledge['bee_hive_products'] as $item) {
                    if (is_array($item) && ! empty($item['name'])) {
                        $hiveNames[] = trim((string) $item['name']);
                    }
                }
            }
            $hiveNames = array_values(array_unique(array_filter($hiveNames)));
            if (! empty($hiveNames)) {
                $priorityLines[] = 'منتجات خلية النحل (' . count($hiveNames) . '): ' . implode('، ', $hiveNames);
            }

            if (! empty($knowledge['standard_sizes'])) {
                $priorityLines[] = 'الأحجام القياسية للعسل: ' . trim((string) $knowledge['standard_sizes']);
            }
        }

        if ($asksShipping) {
            foreach (['order_fulfillment_policy', 'shipping_and_payment', 'faq'] as $sectionKey) {
                if (! empty($knowledge[$sectionKey])) {
                    $sectionJson = is_array($knowledge[$sectionKey])
                        ? json_encode($knowledge[$sectionKey], JSON_UNESCAPED_UNICODE)
                        : (string) $knowledge[$sectionKey];
                    $priorityLines[] = $sectionKey . ': ' . $sectionJson;
                }
            }
        }

        $terms = $this->searchTerms($query);

        $scoredItems = [];
        $fallbackItems = [];

        $flatten = function ($node, string $prefix = '') use (&$flatten, &$scoredItems, &$fallbackItems, $terms) {
            if (is_scalar($node) || $node === null) {
                $val = trim((string) $node);
                if ($val === '') {
                    return;
                }

                $line = ($prefix !== '' ? $prefix . ': ' : '') . $val;
                $fallbackItems[] = $line;

                $haystack = $this->normalizeArabic($line);
                $score = 0;

                foreach ($terms as $term) {
                    if (mb_strpos($haystack, $term, 0, 'UTF-8') !== false) {
                        $score++;
                    }
                }

                if ($score > 0) {
                    $scoredItems[] = ['score' => $score, 'text' => $line];
                }

                return;
            }

            if (is_array($node)) {
                foreach ($node as $key => $value) {
                    $nextPrefix = $prefix !== '' ? $prefix . ' > ' . (string) $key : (string) $key;
                    $flatten($value, $nextPrefix);
                }
            }
        };

        $flatten($knowledge);

        usort($scoredItems, fn ($a, $b) => $b['score'] <=> $a['score']);

        $selected = [];
        $used = [];

        foreach ($priorityLines as $pLine) {
            if (! isset($used[$pLine])) {
                $selected[] = $pLine;
                $used[$pLine] = true;
            }
        }

        foreach ($scoredItems as $item) {
            if (! isset($used[$item['text']])) {
                $selected[] = $item['text'];
                $used[$item['text']] = true;
            }
        }

        if (! $asksCatalog) {
            foreach ($fallbackItems as $line) {
                if (! isset($used[$line])) {
                    $selected[] = $line;
                    $used[$line] = true;
                }
            }
        }

        $joined = implode("\n", $selected);
        if (mb_strlen($joined, 'UTF-8') > $maxChars) {
            return mb_substr($joined, 0, $maxChars, 'UTF-8') . '...';
        }

        return $joined;
    }

    private function buildFallbackReply(array $knowledge, string $query): string
    {
        $lowerQuery = mb_strtolower($query, 'UTF-8');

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