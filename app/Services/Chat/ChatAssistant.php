<?php

namespace App\Services\Chat;

use App\Models\User;
use App\Services\Store\Contracts\CatalogService;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * المساعد البائع: يفهم الطلب ويرد بنص + "كتل" تفاعلية يرسمها الويدجت
 * (بطاقات منتجات بأحجام وكميات، ملخص السلة، أزرار).
 *
 * المبدأ: الذكاء الاصطناعي يقترح فقط؛ الأسعار والمخزون من قاعدة البيانات دائماً،
 * وأي إضافة/حذف/انتقال يتم بزر يضغطه الزبون في المتصفح.
 *
 * شكل الرد:
 *   ['reply' => string, 'blocks' => list<array>]
 *   blocks: {type: products, items: [card...]} | {type: cart, ...} | {type: actions, items: [action...]}
 *   action: {type: ask|open_cart|checkout|remove_from_cart|add_all, labelAr, labelEn, ...}
 */
class ChatAssistant
{
    private const MAX_CARDS = 4;

    /** @var array<string, array>|null slug → بطاقة المنتج (بأسعار هذا المستخدم) — لمدة الرسالة الواحدة فقط */
    private ?array $catalog = null;

    public function __construct(
        private readonly StoreKnowledge $knowledge,
        private readonly CatalogService $catalogService,
    ) {
    }

    /**
     * @param list<array{role:string, text:string}> $history آخر رسائل المحادثة (للسياق)
     * @param list<array{variantId:int, qty:int}>   $cart    محتوى السلة في المتصفح (يُعاد تسعيره من القاعدة)
     */
    public function reply(?User $user, string $message, array $history = [], array $cart = [], ?string $page = null): ?array
    {
        $knowledge = $this->knowledge->loadKnowledge();
        if ($knowledge === null) {
            return null;
        }

        $en = $this->knowledge->isEnglish($message) || app()->getLocale() === 'en';
        $this->catalog = null; // كل رسالة بأسعار ومخزون وعروض اللحظة
        $catalog = $this->catalogFor($user);
        $cartView = $this->cartView($cart, $catalog);

        if ($this->knowledge->isGreeting($message)) {
            $storeName = (string) data_get($knowledge, 'store_name', 'متجر العسل');

            return $this->result($en
                ? 'Welcome to Esraa Royal Honey! I can help you choose honey, compare products, check prices and add them to your cart.'
                : "أهلاً بك في {$storeName}! يسعدني مساعدتك باختيار العسل المناسب، ومقارنة المنتجات، ومعرفة الأسعار، وإضافتها لسلتك مباشرة.");
        }

        if ($answer = $this->cartIntent($message, $cartView, $en)) {
            return $answer;
        }

        return $this->aiReply($user, $message, $history, $cartView, $page, $knowledge, $catalog, $en);
    }

    // ───────────────────────── السلة ─────────────────────────

    /** أسئلة السلة تُجاب من القاعدة مباشرة (أسرع، ولا تحتاج الذكاء الاصطناعي) */
    private function cartIntent(string $message, array $cartView, bool $en): ?array
    {
        $k = $this->knowledge;

        $wantsRemove = $k->containsAny($message, ['شيل', 'شيلي', 'احذف', 'احذفي', 'امسح', 'امسحي', 'نزل من السله', 'remove', 'delete', 'take out']);
        if ($wantsRemove && $cartView['lines']) {
            $matches = $this->linesMentioned($message, $cartView['lines']);
            $targets = $matches ?: $cartView['lines'];

            return $this->result(
                $matches
                    ? ($en ? 'Confirm the item to remove from your cart:' : 'أكّد المنتج اللي بدك تشيله من السلة:')
                    : ($en ? 'Which item should I remove from your cart?' : 'أي منتج بدك تشيل من السلة؟'),
                [$this->actions(array_map(fn ($line) => [
                    'type'      => 'remove_from_cart',
                    'variantId' => $line['variantId'],
                    'labelAr'   => '🗑️ احذف ' . $line['nameAr'] . ' (' . $line['sizeAr'] . ')',
                    'labelEn'   => '🗑️ Remove ' . $line['nameEn'] . ' (' . $line['sizeEn'] . ')',
                ], array_slice($targets, 0, 6)))]
            );
        }

        $asksCart = $k->containsAny($message, ['سلتي', 'بسلتي', 'شو في السله', 'شو بالسله', 'ايش في السله', 'ملخص السله', 'لخص السله', 'محتوى السله', 'my cart', "what's in the cart", 'what is in the cart', 'cart summary']);
        if (! $asksCart) {
            return null;
        }

        if (! $cartView['lines']) {
            return $this->result(
                $en ? 'Your cart is empty for now. Tell me what you are looking for and I will suggest something 🍯' : 'سلتك فاضية حالياً. قلّي شو عم تدوّر وبقترحلك 🍯',
                [$this->actions([
                    $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
                    $this->ask('🔥 العروض', '🔥 Offers', 'شو العروض الحالية؟', 'What offers do you have?'),
                ])]
            );
        }

        return $this->result(
            $en ? 'Here is your cart:' : 'هاد ملخص سلتك:',
            [
                ['type' => 'cart'] + $cartView,
                $this->actions([
                    ['type' => 'open_cart', 'labelAr' => '🛒 افتح السلة', 'labelEn' => '🛒 Open cart'],
                    ['type' => 'checkout', 'labelAr' => '✅ أكمل الطلب', 'labelEn' => '✅ Checkout'],
                    $this->ask('➕ بدي شي تاني', '➕ Something else', 'شو بتنصحني كمان؟', 'What else do you recommend?'),
                ]),
            ]
        );
    }

    /** أسطر السلة المذكورة بالاسم (وبالحجم إن ذُكر) في رسالة الزبون */
    private function linesMentioned(string $message, array $lines): array
    {
        $found = array_values(array_filter($lines, fn ($line) => $this->mentionsName($message, $line['nameAr'], $line['nameEn'])));
        $grams = $this->gramsIn($message);
        if ($grams && count($found) > 1) {
            $bySize = array_values(array_filter($found, fn ($line) => $line['grams'] === $grams));
            $found = $bySize ?: $found;
        }

        return $found;
    }

    /**
     * السلة القادمة من المتصفح بأسعار القاعدة لهذا المستخدم (لا نثق بأي سعر من المتصفح).
     *
     * @return array{lines: list<array>, count: int, total: float, savings: float}
     */
    private function cartView(array $cart, array $catalog): array
    {
        $variants = [];
        foreach ($catalog as $product) {
            foreach ($product['variants'] as $variant) {
                $variants[$variant['id']] = [$product, $variant];
            }
        }

        $lines = [];
        $total = 0.0;
        $savings = 0.0;
        foreach ($cart as $row) {
            $id = (int) ($row['variantId'] ?? 0);
            $qty = max(0, (int) ($row['qty'] ?? 0));
            if (! $qty || ! isset($variants[$id])) {
                continue;
            }
            [$product, $variant] = $variants[$id];
            $lineTotal = $variant['price'] * $qty;
            $total += $lineTotal;
            $savings += max(0, $variant['basePrice'] - $variant['price']) * $qty;
            $lines[] = [
                'variantId' => $id,
                'slug'      => $product['slug'],
                'nameAr'    => $product['nameAr'],
                'nameEn'    => $product['nameEn'],
                'sizeAr'    => $variant['labelAr'],
                'sizeEn'    => $variant['labelEn'],
                'grams'     => $variant['grams'],
                'qty'       => $qty,
                'price'     => $variant['price'],
                'lineTotal' => $lineTotal,
            ];
        }

        return ['lines' => $lines, 'count' => array_sum(array_column($lines, 'qty')), 'total' => $total, 'savings' => $savings];
    }

    // ───────────────────────── الذكاء الاصطناعي ─────────────────────────

    private function aiReply(?User $user, string $message, array $history, array $cartView, ?string $page, array $knowledge, array $catalog, bool $en): array
    {
        $apiKey = config('services.llm.key');
        if (! $apiKey) {
            return $this->fallback($knowledge, $message, $catalog);
        }

        $messages = [['role' => 'system', 'content' => $this->systemPrompt($user, $message, $cartView, $page, $knowledge, $en)]];
        foreach (array_slice($history, -8) as $turn) {
            $text = trim((string) ($turn['text'] ?? ''));
            if ($text !== '') {
                $messages[] = ['role' => ($turn['role'] ?? '') === 'user' ? 'user' : 'assistant', 'content' => mb_substr($text, 0, 700, 'UTF-8')];
            }
        }
        $messages[] = ['role' => 'user', 'content' => $message];

        try {
            $response = Http::withToken($apiKey)
                ->connectTimeout(8)
                ->timeout(20)
                ->retry(2, 400, function ($exception) {
                    if ($exception instanceof RequestException && $exception->response) {
                        return in_array($exception->response->status(), [429, 500, 502, 503, 504], true);
                    }

                    return true;
                }, throw: false)
                ->post(config('services.llm.url'), [
                    'model'       => config('services.llm.model'),
                    'temperature' => 0.4,
                    'max_tokens'  => 1000,
                    'messages'    => $messages,
                ]);

            if ($response->failed()) {
                Log::warning('Chatbot LLM failed', ['status' => $response->status(), 'body' => mb_substr($response->body(), 0, 600, 'UTF-8')]);

                return $this->fallback($knowledge, $message, $catalog);
            }

            $content = trim((string) data_get($response->json(), 'choices.0.message.content', ''));
            if ($content === '') {
                return $this->fallback($knowledge, $message, $catalog);
            }

            return $this->fromModel($content, $message, $catalog);
        } catch (\Throwable $e) {
            Log::error('Chatbot LLM exception: ' . $e->getMessage());

            return $this->fallback($knowledge, $message, $catalog);
        }
    }

    private function systemPrompt(?User $user, string $message, array $cartView, ?string $page, array $knowledge, bool $en): string
    {
        $storeName = (string) data_get($knowledge, 'store_name', 'متجر العسل');
        $context = $this->knowledge->buildRelevantKnowledge($knowledge, $message, 14000);

        $who = 'زائر غير مسجّل دخول (يستطيع الإضافة للسلة، ويسجّل الدخول عند إتمام الطلب).';
        if ($user) {
            $who = 'زبون مسجّل باسم ' . $user->first_name . '.';
            $business = $user->businessProfile;
            if ($business) {
                $pct = (int) round(100 * (float) config('store.business_discounts.' . $business->business_type, 0));
                $who .= match ($business->approval_status) {
                    'approved' => " حساب تجاري معتمد ({$business->business_type}) بحسم {$pct}%: الأسعار في البطاقات هي أسعاره التجارية.",
                    'rejected' => ' حساب تجاري لم يُعتمد بعد (أسعاره عادية، ينصح بالتواصل مع المتجر).',
                    default    => " حساب تجاري قيد المراجعة (أسعاره عادية حتى الاعتماد، بعدها حسم {$pct}%).",
                };
            }
        }

        $cartText = $cartView['lines']
            ? implode('؛ ', array_map(fn ($l) => "{$l['qty']} × {$l['nameAr']} ({$l['sizeAr']})", $cartView['lines'])) . ' — المجموع ' . number_format($cartView['total'])
            : 'فارغة';

        return "أنت «مساعد إسراء»، بائع لبق وخبير عسل في متجر {$storeName}. مهمتك مساعدة الزبون على اختيار المنتج المناسب وإضافته لسلته.\n"
            . "القواعد:\n"
            . "1. اعتمد فقط على بيانات المتجر بالأسفل. لا تخترع منتجات أو أسعاراً أو معلومات طبية.\n"
            . "2. عندما تذكر أو تقترح منتجات محددة، ضعها في products بالـ slug حتى تظهر للزبون بطاقات فيها الأحجام والأسعار وزر الإضافة. لا تكرر جدول الأسعار كاملاً في النص لأن البطاقات تعرضه؛ اذكر السعر الأهم فقط إن لزم.\n"
            . "3. إذا قال الزبون إنه يريد منتجاً (بدي/أعطني/ضيف)، ضعه في products مع grams (الحجم بالغرام إن ذكره: نص كيلو=500، كيلو=1000، ربع كيلو=250) و qty (الكمية إن ذكرها)، وقل له إنه يستطيع الإضافة بالزر. أنت لا تضيف شيئاً بنفسك.\n"
            . "4. إذا كان طلبه عاماً (مثل: بدي عسل منيح)، اسأله سؤالاً واحداً قصيراً عن الغرض، وضع خيارات في quick_replies (مثل: للسعال، للطاقة، هدية، للأكل اليومي).\n"
            . "5. للتوصية حسب الحاجة استخدم فوائد المنتجات المكتوبة فقط، اقترح 2-3 منتجات، وأضف جملة قصيرة أن هذا ليس نصيحة طبية.\n"
            . "6. لا تقترح حجماً نفدت كميته. كن موجزاً ودوداً، بلا مقدمات طويلة وبلا علامات **.\n"
            . "7. اكتب بلغة الزبون: العربية افتراضياً، والإنكليزية إن كتب بالإنكليزية" . ($en ? ' (الزبون يكتب بالإنكليزية الآن: reply و quick_replies بالإنكليزية).' : '.') . "\n\n"
            . "أعد ردك بصيغة JSON فقط، بدون أي نص خارجه، بهذا الشكل:\n"
            . '{"reply": "نص الرد", "products": [{"slug": "sidr-honey", "grams": 500, "qty": 2}], "quick_replies": ["خيار قصير"]}' . "\n"
            . "products فارغة [] إن لم تذكر منتجاً محدداً (حد أقصى 4). grams و qty قيمتها null إن لم تُذكر. quick_replies حتى 3 خيارات قصيرة يضغطها الزبون كرسالة، أو [].\n\n"
            . "عن الزبون: {$who}\n"
            . "سلته الحالية: {$cartText}\n"
            . ($page ? "الصفحة التي يتصفحها: {$page}\n" : '')
            . "\nبيانات المتجر:\n" . $context;
    }

    /** رد النموذج (JSON أو نص عادي) → نص + بطاقات من القاعدة */
    private function fromModel(string $content, string $message, array $catalog): array
    {
        $data = $this->decodeJson($content);

        if (! is_array($data) || ! isset($data['reply'])) {
            // النموذج رد بنص عادي: نعرضه، مع بطاقات للمنتجات المذكورة بالاسم في السؤال
            $reply = $this->clean($content);

            return $this->result($reply, $this->cardsBlock($this->mentionedCards($message, $catalog), $message));
        }

        $cards = [];
        foreach (array_slice((array) ($data['products'] ?? []), 0, self::MAX_CARDS) as $item) {
            $slug = is_array($item) ? (string) ($item['slug'] ?? '') : (string) $item;
            $product = $catalog[$slug] ?? $this->findBySlugOrName($slug, $catalog);
            if (! $product || isset($cards[$product['slug']])) {
                continue;
            }
            $cards[$product['slug']] = $this->withPreselect(
                $product,
                is_array($item) && is_numeric($item['grams'] ?? null) ? (int) $item['grams'] : null,
                is_array($item) && is_numeric($item['qty'] ?? null) ? (int) $item['qty'] : null,
            );
        }

        if (! $cards) {
            foreach ($this->mentionedCards($message, $catalog) as $card) {
                $cards[$card['slug']] = $card;
            }
        }

        $blocks = $this->cardsBlock(array_values($cards), $message);

        $quick = array_values(array_filter(array_map(
            fn ($q) => mb_substr(trim((string) $q), 0, 60, 'UTF-8'),
            array_slice((array) ($data['quick_replies'] ?? []), 0, 3)
        )));
        if ($quick) {
            $blocks[] = $this->actions(array_map(fn ($q) => ['type' => 'ask', 'labelAr' => $q, 'labelEn' => $q, 'text' => $q], $quick));
        }

        $reply = $this->clean((string) $data['reply']);

        return $this->result($reply !== '' ? $reply : ($cards ? '👇' : $this->clean($content)), $blocks);
    }

    private function fallback(array $knowledge, string $message, array $catalog): array
    {
        return $this->result(
            $this->knowledge->buildFallbackReply($knowledge, $message),
            $this->cardsBlock($this->mentionedCards($message, $catalog), $message)
        );
    }

    // ───────────────────────── بطاقات المنتجات ─────────────────────────

    /** @return array<string, array> slug → بطاقة (أسعار هذا المستخدم: عادي/تجاري/عرض) */
    private function catalogFor(?User $user): array
    {
        if ($this->catalog !== null) {
            return $this->catalog;
        }

        $this->catalog = [];
        try {
            foreach ([CatalogService::HONEY => '/honey-types', CatalogService::HIVE_PRODUCTS => '/bee-products'] as $category => $url) {
                foreach ($this->catalogService->productsFor($category, $user) as $product) {
                    $this->catalog[$product['slug']] = [
                        'slug'     => $product['slug'],
                        'category' => $category,
                        'url'      => $url,
                        'nameAr'   => $product['nameAr'],
                        'nameEn'   => $product['nameEn'],
                        'image'    => $product['image'],
                        'offer'    => $product['offer'] ? ['maxPercent' => $product['offer']['maxPercent'], 'endsAr' => $product['offer']['endsAr'], 'endsEn' => $product['offer']['endsEn']] : null,
                        'variants' => array_map(fn ($v) => [
                            'id'           => $v['id'],
                            'labelAr'      => $v['labelAr'],
                            'labelEn'      => $v['labelEn'],
                            'grams'        => $v['grams'],
                            'price'        => (float) $v['price'],
                            'basePrice'    => (float) $v['basePrice'],
                            'priceSource'  => $v['priceSource'],
                            'offerPercent' => $v['offer']['percent'] ?? null,
                            'stock'        => $v['stock'],
                            'status'       => $v['status'],
                            'image'        => $v['image'] ?? $product['image'],
                        ], $product['variants']),
                        'preselect' => null,
                    ];
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Chatbot: catalog unavailable for cards. ' . $e->getMessage());
        }

        return $this->catalog;
    }

    /** المنتجات المذكورة بالاسم في رسالة الزبون (بطاقات حتى بدون الذكاء الاصطناعي) */
    private function mentionedCards(string $message, array $catalog): array
    {
        $found = array_values(array_filter($catalog, fn ($p) => $this->mentionsName($message, $p['nameAr'], $p['nameEn'])));

        // اسم عام يطابق منتجات كثيرة (مثل "عسل") ليس طلباً لمنتج بعينه
        return count($found) <= 3 ? $found : [];
    }

    /** بطاقات + "أضف الكل" عند أكثر من منتج؛ وتحديد الحجم/الكمية من نص الزبون عند منتج واحد */
    private function cardsBlock(array $cards, string $message): array
    {
        if (! $cards) {
            return [];
        }

        if (count($cards) === 1 && $cards[0]['preselect'] === null) {
            $cards[0] = $this->withPreselect($cards[0], $this->gramsIn($message), $this->qtyIn($message));
        }

        $blocks = [['type' => 'products', 'items' => array_values($cards)]];
        if (count($cards) > 1) {
            $blocks[] = $this->actions([['type' => 'add_all', 'labelAr' => '🛒 أضف الكل للسلة', 'labelEn' => '🛒 Add all to cart']]);
        }

        return $blocks;
    }

    /** اختيار الحجم والكمية مسبقاً في البطاقة (الزبون يغيّرهما قبل الضغط) */
    private function withPreselect(array $card, ?int $grams, ?int $qty): array
    {
        $available = array_values(array_filter($card['variants'], fn ($v) => $v['status'] === 'available'));
        if (! $available) {
            return $card;
        }

        $variant = null;
        if ($grams) {
            foreach ($available as $v) {
                if ($v['grams'] === $grams) {
                    $variant = $v;
                }
            }
        }

        if (! $variant && ! $qty) {
            return $card;
        }

        $variant ??= $available[0];
        $card['preselect'] = [
            'variantId' => $variant['id'],
            'qty'       => max(1, min((int) ($qty ?: 1), (int) $variant['stock'], 99)),
        ];

        return $card;
    }

    private function findBySlugOrName(string $value, array $catalog): ?array
    {
        if ($value === '') {
            return null;
        }
        foreach ($catalog as $product) {
            if ($this->mentionsName($value, $product['nameAr'], $product['nameEn']) || strcasecmp($value, $product['nameEn']) === 0) {
                return $product;
            }
        }

        return null;
    }

    // ───────────────────────── فهم النص ─────────────────────────

    /** هل يذكر النص اسم المنتج؟ (الكلمات المميزة فقط، بعد توحيد الهمزات وحذف "ال") */
    private function mentionsName(string $text, string $nameAr, ?string $nameEn): bool
    {
        $k = $this->knowledge;
        $generic = ['عسل', 'كريم', 'خلطه', 'نحل', 'مع', 'بسم', 'سم', 'طبيعي', 'زيت', 'honey', 'with', 'and', 'bee', 'oil'];

        $words = array_map(fn ($w) => $k->stripArticle($w), preg_split('/[\s\p{P}\p{S}]+/u', $k->normalizeArabic($text), -1, PREG_SPLIT_NO_EMPTY) ?: []);

        foreach ([$nameAr, (string) $nameEn] as $name) {
            $tokens = array_filter(
                array_map(fn ($w) => $k->stripArticle($w), preg_split('/[\s\p{P}\p{S}]+/u', $k->normalizeArabic($name), -1, PREG_SPLIT_NO_EMPTY) ?: []),
                fn ($w) => mb_strlen($w, 'UTF-8') >= 3 && ! in_array($w, $generic, true)
            );
            if ($tokens && array_intersect($tokens, $words)) {
                return true;
            }
        }

        return false;
    }

    /** الحجم المذكور: "500" / "٥٠٠ غرام" / "نص كيلو" / "كيلو" / "ربع" */
    public function gramsIn(string $text): ?int
    {
        $t = $this->knowledge->normalizeArabic(strtr($text, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']));

        // الأرقام لا تُسبق أو تُتبع برقم آخر (حتى لا تُقرأ 300 على أنها 30)
        if (preg_match('/(?<!\d)(30|50|100|125|250|500|1000)(?!\d)\s*(?:غ|غرام|غم|g|gr|gram|grams)?/u', $t, $m)) {
            return (int) $m[1];
        }

        $word = fn (string $w) => (bool) preg_match('/(?:^|[\s\p{P}])' . $w . '(?:$|[\s\p{P}])/u', ' ' . $t . ' ');

        return match (true) {
            str_contains($t, 'نص كيلو') || str_contains($t, 'نصف كيلو') || str_contains($t, 'half kilo') || str_contains($t, 'half a kilo') => 500,
            str_contains($t, 'ربع كيلو') || $word('ربع') => 250,
            $word('كيلو') || $word('بالكيلو') || $word('كيلوغرام') || $word('kg') || $word('kilo') => 1000,
            default => null,
        };
    }

    /** الكمية المذكورة: "علبتين" / "3 علب" / "تلاتة" / "two" */
    public function qtyIn(string $text): ?int
    {
        $t = $this->knowledge->normalizeArabic(strtr($text, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']));

        if (preg_match('/(?<!\d)(\d{1,2})\s*(?:علب|علبه|عبوات|عبوه|حبات|قطع|قطعه|pcs|jars?|x)(?=$|[\s\p{P}])/u', $t, $m)
            || preg_match('/(?:x|×)\s*(\d{1,2})(?!\d)/u', $t, $m)) {
            return (int) $m[1];
        }

        $words = [
            'علبتين' => 2, 'عبوتين' => 2, 'تنتين' => 2, 'اتنين' => 2, 'اثنين' => 2, 'two' => 2,
            'تلات' => 3, 'ثلاث' => 3, 'three' => 3, 'اربع' => 4, 'four' => 4, 'خمس' => 5, 'five' => 5,
            'ست ' => 6, 'سبع' => 7, 'تمان' => 8, 'ثمان' => 8, 'تسع' => 9, 'عشر' => 10,
        ];
        foreach ($words as $word => $n) {
            if (str_contains($t . ' ', $word)) {
                return $n;
            }
        }

        return null;
    }

    // ───────────────────────── أدوات ─────────────────────────

    private function decodeJson(string $content): mixed
    {
        $text = trim(preg_replace('/^```(?:json)?\s*|\s*```$/u', '', trim($content)) ?? $content);
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if ($start === false || $end === false || $end <= $start) {
            return null;
        }

        return json_decode(substr($text, $start, $end - $start + 1), true);
    }

    private function clean(string $text): string
    {
        return trim(str_replace('**', '', $text));
    }

    private function ask(string $labelAr, string $labelEn, string $textAr, string $textEn): array
    {
        return ['type' => 'ask', 'labelAr' => $labelAr, 'labelEn' => $labelEn, 'text' => $textAr, 'textEn' => $textEn];
    }

    private function actions(array $items): array
    {
        return ['type' => 'actions', 'items' => array_values($items)];
    }

    private function result(string $reply, array $blocks = []): array
    {
        return ['reply' => $reply, 'blocks' => array_values(array_filter($blocks))];
    }
}
