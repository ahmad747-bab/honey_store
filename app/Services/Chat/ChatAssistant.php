<?php

namespace App\Services\Chat;

use App\Models\Offer;
use App\Models\User;
use App\Services\Store\Contracts\CatalogService;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Carbon;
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
 *   blocks: {type: products, items: [card...]} | {type: cart, ...} | {type: order, ...} | {type: compare, items: [...]} | {type: checkout} | {type: cart_set, ...} | {type: actions, items: [action...]}
 *   action: {type: ask|open_cart|checkout|remove_from_cart|clear_cart|add_all|navigate|cancel_order|link, labelAr, labelEn, ...}
 */
class ChatAssistant
{
    private const MAX_CARDS = 4;

    /** @var array<string, array>|null slug → بطاقة المنتج (بأسعار هذا المستخدم) — لمدة الرسالة الواحدة فقط */
    private ?array $catalog = null;

    private ?User $currentUser = null;

    private ?string $currentPage = null;

    /** فوائد ومواصفات كل منتج (للمقارنة والتوصية حسب الحاجة) — لا تُرسل مع البطاقات */
    private array $details = [];

    /** ميزانية الزبون إن ذكرها ("بحدود 10,000") — السيرفر يلتزم بها في البطاقات */
    private ?int $budget = null;

    /** مكمّلات مقترحة: مع العسل منتجات الخلية، ومع منتجات الخلية العسل (بالترتيب المفضّل) */
    private const PAIR_WITH_HONEY = ['bee-royal-jelly', 'bee-bread', 'bee-propolis', 'bee-palm-pollen', 'bee-propolis-oil-honey', 'bee-strengthening-mix'];
    private const PAIR_WITH_HIVE = ['sidr-honey', 'mountain-honey', 'thorn-honey', 'black-seed-honey', 'thyme-honey'];

    /** كلمات بأسماء المنتجات ما بتكفي لحالها: "عسل للطاقة" مو طلب لخلطة */
    private const GENERIC_NAME_WORDS = ['عسل', 'كريم', 'خلطه', 'نحل', 'مع', 'بسم', 'سم', 'طبيعي', 'زيت', 'حيويه', 'طاقه', 'دعم', 'تنفسي',
        'honey', 'with', 'and', 'bee', 'oil', 'mix', 'vitality', 'energy', 'support', 'respiratory'];

    /** الخلطات بتنعرف بالعبارة كاملة (اسم العلبة أو أسماء تانية بيستعملها الزبون): اسم المنتج → عبارات الزبون */
    private const NAME_PHRASES = [
        'خلطة مقوية'  => ['خلطة الحيوية', 'خلطة الطاقة', 'خلطة حيوية', 'خلطة طاقة', 'خلطة مقوية', 'الخلطة المقوية', 'vitality & energy mix', 'vitality mix', 'energy mix', 'strengthening mix'],
        'خلطة تنفسية' => ['خلطة الدعم', 'خلطة التنفس', 'خلطة تنفس', 'الخلطة التنفسية', 'respiratory support', 'respiratory mix'],
    ];

    /** حاجات شائعة وكلماتها (للبحث في فوائد المنتجات المكتوبة) */
    private const NEEDS = [
        'respiratory' => ['سعال', 'كحه', 'رشح', 'زكام', 'تنفس', 'صدر', 'ربو', 'بلغم', 'حلق', 'cough', 'cold', 'respiratory', 'throat'],
        'energy'      => ['طاقه', 'رياضه', 'رياضيين', 'تعب', 'نشاط', 'حيويه', 'مقوي', 'energy', 'sport', 'fatigue', 'stamina'],
        'immunity'    => ['مناعه', 'immunity', 'immune'],
        'digestion'   => ['هضم', 'معده', 'قولون', 'امعاء', 'digest', 'stomach', 'colon'],
        'skin'        => ['بشره', 'جلد', 'نضاره', 'skin', 'beauty'],
        'joints'      => ['مفاصل', 'روماتيزم', 'عظام', 'joints', 'rheumat'],
    ];

    /** 🎯 ساعدني اختار: 3 أسئلة بأزرار (لمين؟ لشو؟ قديش؟) → 2-3 منتجات مناسبة */
    private const PICK_WHO = [
        'me'     => ['🙋 إلي', '🙋 For me'],
        'family' => ['👨‍👩‍👧 للعيلة', '👨‍👩‍👧 For the family'],
        'kids'   => ['🧒 للأولاد', '🧒 For kids'],
        'gift'   => ['🎁 هدية', '🎁 A gift'],
    ];
    private const PICK_NEED = [
        'immunity'    => ['🛡️ المناعة', '🛡️ Immunity'],
        'energy'      => ['⚡ طاقة ونشاط', '⚡ Energy'],
        'respiratory' => ['🍋 السعال والحلق', '🍋 Cough & throat'],
        'digestion'   => ['🌿 الهضم', '🌿 Digestion'],
        'taste'       => ['😋 للأكل اليومي', '😋 Everyday taste'],
    ];
    /** [عربي، إنكليزي، أعلى سعر للعبوة أو null] */
    private const PICK_BUDGET = [
        'low'  => ['💵 أقل من 3,000', '💵 Under 3,000', 3000],
        'mid'  => ['💰 لحد 7,000', '💰 Up to 7,000', 7000],
        'high' => ['👑 ما بتفرق', "👑 Doesn't matter", null],
    ];

    public function __construct(
        private readonly StoreKnowledge $knowledge,
        private readonly CatalogService $catalogService,
        private readonly OrderService $orders,
    ) {
    }

    /**
     * @param list<array{role:string, text:string}> $history آخر رسائل المحادثة (للسياق)
     * @param list<array{variantId:int, qty:int}>   $cart    محتوى السلة في المتصفح (يُعاد تسعيره من القاعدة)
     */
    public function reply(?User $user, string $message, array $history = [], array $cart = [], ?string $page = null, ?array $pick = null): ?array
    {
        $knowledge = $this->knowledge->loadKnowledge();
        if ($knowledge === null) {
            return null;
        }

        $en = $this->knowledge->isEnglish($message) || app()->getLocale() === 'en';
        $this->catalog = null; // كل رسالة بأسعار ومخزون وعروض اللحظة
        $this->currentUser = $user;
        $this->currentPage = $page;
        $this->details = [];
        $this->budget = $this->budgetIn($message);
        $catalog = $this->catalogFor($user);
        $cartView = $this->cartView($cart, $catalog);

        if ($this->knowledge->isGreeting($message)) {
            return $this->greeting($user, (string) data_get($knowledge, 'store_name', 'متجر العسل'), $en);
        }

        // الترتيب مهم: ساعدني اختار، إعادة الطلب، الإلغاء، تتبع الطلب، السلة، التنقل، وغير ذلك للذكاء الاصطناعي
        if ($answer = $this->pickerIntent($message, $pick, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->reorderIntent($user, $message, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->cancelIntent($user, $message, $page, $en)) {
            return $answer;
        }
        if ($answer = $this->complaintIntent($user, $message, $history, $cartView, $page, $en)) {
            return $answer;
        }
        if ($answer = $this->orderStatusIntent($user, $message, $page, $en)) {
            return $answer;
        }
        if ($answer = $this->handoffIntent($user, $message, $history, $cartView, $en)) {
            return $answer;
        }
        if ($answer = $this->clearCartIntent($message, $cartView, $en)) {
            return $answer;
        }
        if ($answer = $this->qtyIntent($message, $cartView, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->checkoutIntent($user, $message, $cartView, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->cartIntent($message, $cartView, $en)) {
            return $answer;
        }
        if ($answer = $this->diabetesIntent($message, $en)) {
            return $answer;
        }
        if ($answer = $this->pairIntent($message, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->compareIntent($message, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->tradeIntent($user, $message, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->royalIntent($user, $message, $page, $en)) {
            return $answer;
        }
        if ($answer = $this->offersIntent($user, $message, $catalog, $en)) {
            return $answer;
        }
        if ($answer = $this->navigationIntent($user, $message, $page, $en)) {
            return $answer;
        }

        return $this->aiReply($user, $message, $history, $cartView, $page, $knowledge, $catalog, $en);
    }

    // ───────────────────────── الترحيب ─────────────────────────

    /** ترحيب شخصي: باسم الزبون، وحالة طلبه الأخير، وأسعاره التجارية إن كانت مفعّلة */
    private function greeting(?User $user, string $storeName, bool $en): array
    {
        if (! $user) {
            return $this->result(
                $en
                    ? 'Welcome to Esraa Royal Honey! 🌼 Tell me what you are looking for: I can help you choose, compare honey types and add them to your cart right here.'
                    : "أهلاً بك في {$storeName}! 🌼 قلّي شو عم تدوّر: بساعدك تختار، وبقارنلك بين الأنواع، وبضيفلك ياه عالسلة من هون.",
                [$this->actions([
                    $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
                    $this->ask('🔥 العروض', '🔥 Offers', 'شو العروض الحالية؟', 'What offers do you have?'),
                    $this->ask('🎯 ساعدني اختار', '🎯 Help me choose', 'بدي عسل منيح، ساعدني اختار', 'I want good honey, help me choose'),
                ])]
            );
        }

        $name = $user->first_name;
        $lines = [$en ? "Hi {$name} 👋 Great to see you again!" : "أهلين {$name} 👋 نوّرت!"];

        $business = $user->businessProfile;
        if ($business?->hasTradePrices()) {
            $pct = $business->discountPercent();
            $lines[] = $en ? "✅ Your trade prices ({$pct}% off) are active." : "✅ أسعارك التجارية (حسم {$pct}%) مفعّلة.";
        }

        $last = null;
        try {
            $last = $this->orders->forUser($user, 1)->items()[0] ?? null;
        } catch (\Throwable $e) {
            Log::warning('Chatbot: orders unavailable for greeting. ' . $e->getMessage());
        }
        if ($last) {
            $status = config('store.order_statuses.' . $last['status']);
            $lines[] = $en
                ? "📦 Your last order #{$last['id']} is: " . ($status['en'] ?? $last['status']) . '.'
                : "📦 طلبك الأخير #{$last['id']} حالته: " . ($status['ar'] ?? $last['status']) . '.';
        }
        $lines[] = $en ? 'What can I get you today? 🍯' : 'شو بتحب نجيبلك اليوم؟ 🍯';

        return $this->result(implode("\n", $lines), [$this->actions(array_filter([
            $last ? $this->ask('📦 تابع طلبي', '📦 Track my order', 'وين طلبي؟', 'Where is my order?') : null,
            $this->ask('🔥 العروض', '🔥 Offers', 'شو العروض الحالية؟', 'What offers do you have?'),
            $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
        ]))]);
    }

    // ───────────────────────── التنقل ─────────────────────────

    /**
     * الصفحات التي يستطيع المساعد أخذ الزبون إليها (بزر دائماً). قائمة مغلقة: لا روابط من النموذج.
     *
     * @return array<string, array{url:string, ar:string, en:string, login:bool, words:list<string>}>
     */
    private function navTargets(?string $page): array
    {
        $return = $page && str_starts_with($page, '/') && ! str_starts_with($page, '//') ? $page : '/';

        return [
            'orders'    => ['url' => route('account.orders'), 'ar' => '📦 طلباتي', 'en' => '📦 My orders', 'login' => true, 'words' => ['طلباتي', 'طلبياتي', 'صفحه الطلبات', 'my orders', 'orders page']],
            'addresses' => ['url' => route('account.addresses'), 'ar' => '📍 عناويني', 'en' => '📍 My addresses', 'login' => true, 'words' => ['عناويني', 'عنواني', 'العناوين', 'my addresses', 'addresses']],
            'profile'   => ['url' => route('account.profile'), 'ar' => '👤 حسابي', 'en' => '👤 My account', 'login' => true, 'words' => ['حسابي', 'معلوماتي', 'بروفايلي', 'my account', 'my profile', 'profile']],
            'honey'     => ['url' => url('/honey-types'), 'ar' => '🍯 أنواع العسل', 'en' => '🍯 Honey types', 'login' => false, 'words' => ['انواع العسل', 'صفحه العسل', 'قسم العسل', 'honey types', 'honey page']],
            'hive'      => ['url' => url('/bee-products'), 'ar' => '🐝 منتجات الخلية', 'en' => '🐝 Hive products', 'login' => false, 'words' => ['منتجات الخليه', 'منتجات النحل', 'bee products', 'hive products']],
            'offers'    => ['url' => route('offers'), 'ar' => '🔥 صفحة العروض', 'en' => '🔥 Offers page', 'login' => false, 'words' => ['صفحه العروض', 'offers page']],
            'home'      => ['url' => url('/'), 'ar' => '🏠 الرئيسية', 'en' => '🏠 Home', 'login' => false, 'words' => ['الرئيسيه', 'الصفحه الرئيسيه', 'home page', 'homepage', 'home']],
            'about'     => ['url' => url('/about'), 'ar' => 'ℹ️ من نحن', 'en' => 'ℹ️ About us', 'login' => false, 'words' => ['من نحن', 'عنكم', 'about us', 'about']],
            // مبني داخل public/m، وقد لا يكون موجوداً على نسخة مطوّر
            ...(is_file(public_path('m/index.html')) ? ['app' => ['url' => url('/m') . '/', 'ar' => '📱 افتح التطبيق', 'en' => '📱 Open the app', 'login' => false, 'words' => ['التطبيق', 'mobile app', 'the app']]] : []),
            'login'     => ['url' => route('auth.access', ['return' => $return]), 'ar' => '🔑 تسجيل الدخول', 'en' => '🔑 Log in', 'login' => false, 'words' => ['تسجيل الدخول', 'تسجيل دخول', 'سجل دخول', 'سجلني دخول', 'login', 'log in', 'sign in']],
            'register'  => ['url' => route('auth.access', ['mode' => 'register', 'return' => $return]), 'ar' => '✍️ إنشاء حساب', 'en' => '✍️ Create account', 'login' => false, 'words' => ['انشاء حساب', 'حساب جديد', 'افتح حساب', 'سجلني', 'register', 'sign up', 'create account']],
            'cart'      => ['url' => '', 'ar' => '🛒 السلة', 'en' => '🛒 Cart', 'login' => false, 'words' => ['السله', 'cart', 'basket']],
            'checkout'  => ['url' => '', 'ar' => '✅ إتمام الطلب', 'en' => '✅ Checkout', 'login' => false, 'words' => ['اتمام الطلب', 'اكمل الطلب', 'كمل الطلب', 'checkout', 'check out']],
        ];
    }

    /** زر الانتقال لصفحة (أو زر الدخول إن كانت تحتاج حساباً والزبون زائر) */
    private function navAction(string $key, ?User $user, ?string $page): ?array
    {
        $target = $this->navTargets($page)[$key] ?? null;
        if (! $target) {
            return null;
        }
        if ($key === 'cart') {
            return ['type' => 'open_cart', 'labelAr' => '🛒 افتح السلة', 'labelEn' => '🛒 Open cart'];
        }
        if ($key === 'checkout') {
            return ['type' => 'checkout', 'labelAr' => '✅ أكمل الطلب', 'labelEn' => '✅ Checkout'];
        }
        if ($target['login'] && ! $user) {
            return $this->loginAction(parse_url($target['url'], PHP_URL_PATH) ?: '/');
        }

        return ['type' => 'navigate', 'url' => $target['url'], 'labelAr' => $target['ar'], 'labelEn' => $target['en']];
    }

    private function loginAction(string $returnTo): array
    {
        return ['type' => 'navigate', 'url' => route('auth.access', ['return' => $returnTo]), 'labelAr' => '🔑 سجّل دخول', 'labelEn' => '🔑 Log in'];
    }

    /** "خدني على طلباتي" / "افتح السلة" / "take me to honey types" → زر */
    private function navigationIntent(?User $user, string $message, ?string $page, bool $en): ?array
    {
        $k = $this->knowledge;
        $plain = trim(preg_replace('/[\p{P}\p{S}\s]+/u', ' ', $k->normalizeArabic($message)) ?? '');
        $hasVerb = $k->containsAny($message, ['خدني', 'خذني', 'وديني', 'روحني', 'روح على', 'روح ع', 'افتح', 'افتحلي', 'فتحلي', 'اعرضلي', 'وريني', 'فرجيني', 'انقلني', 'بدي روح', 'take me', 'go to', 'open', 'navigate', 'bring me']);
        $short = count(preg_split('/\s+/u', $plain, -1, PREG_SPLIT_NO_EMPTY) ?: []) <= 3;

        if (! $hasVerb && ! $short) {
            return null;
        }

        foreach ($this->navTargets($page) as $key => $target) {
            $hit = array_filter($target['words'], fn ($w) => $plain === $k->normalizeArabic($w) || ($hasVerb && $k->containsAny($message, [$w])));
            if (! $hit) {
                continue;
            }
            // "سلتي" بدون فعل = ملخص السلة (يُعالج قبل هذا)، و"السلة" وحدها هنا تعني فتحها
            $action = $this->navAction($key, $user, $page);
            $needsLogin = $action['type'] === 'navigate' && str_contains($action['url'], '/access') && ! in_array($key, ['login', 'register'], true);

            return $this->result(
                $needsLogin
                    ? ($en ? 'This page needs you to log in first:' : 'هالصفحة بدها تسجيل دخول أول:')
                    : ($en ? 'Sure, tap to go 👇' : 'تكرم، اكبس هون 👇'),
                [$this->actions([$action])]
            );
        }

        return null;
    }

    // ───────────────────────── الطلبات ─────────────────────────

    private function wantsOrderStatus(string $message): bool
    {
        return $this->knowledge->containsAny($message, [
            'وين طلبي', 'وين صار طلبي', 'شو صار بطلبي', 'شو صار مع طلبي', 'حاله طلبي', 'حاله الطلب', 'تتبع طلبي', 'تتبع الطلب',
            'وصل طلبي', 'متى بيوصل', 'امتى بيوصل', 'متى يوصل', 'طلبي وين', 'اخر طلب', 'آخر طلب',
            'where is my order', 'order status', 'track my order', 'track order', 'my last order', 'when will my order',
        ]);
    }

    /** "وين طلبي؟" / "شو صار بطلب 49؟" → بطاقة تتبع من طلبات الزبون فقط */
    private function orderStatusIntent(?User $user, string $message, ?string $page, bool $en): ?array
    {
        $number = $this->orderNumberIn($message);
        if (! $this->wantsOrderStatus($message) && ! ($number && $this->knowledge->containsAny($message, ['طلب', 'order']))) {
            return null;
        }

        if (! $user) {
            return $this->result(
                $en ? 'To see your orders, please log in first 👇' : 'لتشوف طلباتك سجّل دخول أول 👇',
                [$this->actions([$this->loginAction(route('account.orders', [], false))])]
            );
        }

        $orders = $this->orders->forUser($user, 20)->items();
        if (! $orders) {
            return $this->result(
                $en ? "You don't have any orders yet. Shall I suggest something? 🍯" : 'ما عندك طلبات لسا. بتحب اقترحلك شي؟ 🍯',
                [$this->actions([
                    $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
                    $this->navAction('honey', $user, $page),
                ])]
            );
        }

        $order = $number ? collect($orders)->firstWhere('id', $number) : $orders[0];
        if (! $order) {
            return $this->result(
                $en ? "I couldn't find order #{$number} in your account." : "ما لقيت الطلب #{$number} بحسابك.",
                [$this->actions([$this->navAction('orders', $user, $page)])]
            );
        }

        $status = config('store.order_statuses.' . $order['status']);
        $others = count($orders) - 1;

        return $this->result(
            ($en
                ? "Order #{$order['id']} is: {$status['en']}."
                : "طلبك #{$order['id']} حالته: {$status['ar']}.")
            . ($others > 0 && ! $number ? ($en ? " You have {$others} more orders on the orders page." : " وعندك {$others} طلبات تانية بصفحة طلباتي.") : ''),
            [
                $this->orderBlock($order),
                $this->actions(array_filter([
                    ['type' => 'navigate', 'url' => route('account.orders') . '#order-' . $order['id'], 'labelAr' => '📦 تفاصيل الطلب', 'labelEn' => '📦 Order details'],
                    $others > 0 ? $this->navAction('orders', $user, $page) : null,
                ])),
            ]
        );
    }

    /** "ألغِ طلبي" → بطاقة الطلب + زر إلغاء يحتاج تأكيداً (للطلب قيد المراجعة فقط) */
    private function cancelIntent(?User $user, string $message, ?string $page, bool $en): ?array
    {
        $k = $this->knowledge;
        if ($k->containsAny($message, ['السله', 'cart', 'basket'])
            || ! $k->containsAny($message, ['الغي طلبي', 'الغاء طلبي', 'الغاء الطلب', 'الغي الطلب', 'لغي الطلب', 'لغي طلبي', 'بدي الغي', 'الغ الطلب', 'الغيلي', 'cancel my order', 'cancel order', 'cancel the order'])) {
            return null;
        }

        if (! $user) {
            return $this->result(
                $en ? 'Please log in first to manage your orders 👇' : 'سجّل دخول أول لتقدر تدير طلباتك 👇',
                [$this->actions([$this->loginAction(route('account.orders', [], false))])]
            );
        }

        $orders = collect($this->orders->forUser($user, 20)->items());
        $number = $this->orderNumberIn($message);
        $order = $number ? $orders->firstWhere('id', $number) : ($orders->firstWhere('canCancel', true) ?? $orders->first());

        if (! $order) {
            return $this->result(
                $number ? ($en ? "I couldn't find order #{$number} in your account." : "ما لقيت الطلب #{$number} بحسابك.") : ($en ? "You don't have any orders." : 'ما عندك طلبات.'),
                [$this->actions(array_filter([$this->navAction('orders', $user, $page)]))]
            );
        }

        if (! $order['canCancel']) {
            $status = config('store.order_statuses.' . $order['status']);
            $phone = config('services.whatsapp.phone');

            return $this->result(
                $en
                    ? "Order #{$order['id']} is already «{$status['en']}», so it can't be cancelled from the website. Contact us on WhatsApp and we'll help."
                    : "طلبك #{$order['id']} صار «{$status['ar']}»، فما عاد ينلغى من الموقع. تواصل معنا واتساب ومنساعدك.",
                [
                    $this->orderBlock($order),
                    $this->actions(array_filter([
                        $phone ? ['type' => 'link', 'url' => 'https://wa.me/' . $phone, 'labelAr' => '💬 واتساب', 'labelEn' => '💬 WhatsApp'] : null,
                    ])),
                ]
            );
        }

        return $this->result(
            $en
                ? "This is order #{$order['id']}. Tap cancel, then tap again to confirm:"
                : "هاد طلبك #{$order['id']}. اكبس «إلغاء» وبعدين اكبس مرة تانية للتأكيد:",
            [
                $this->orderBlock($order),
                $this->actions([
                    ['type' => 'cancel_order', 'orderId' => $order['id'], 'url' => route('account.orders.cancel', $order['id']), 'labelAr' => '✖️ إلغاء الطلب #' . $order['id'], 'labelEn' => '✖️ Cancel order #' . $order['id']],
                    ['type' => 'navigate', 'url' => route('account.orders') . '#order-' . $order['id'], 'labelAr' => '📦 تفاصيل الطلب', 'labelEn' => '📦 Order details'],
                ]),
            ]
        );
    }

    /** بطاقة تتبع الطلب: المراحل وأوقاتها والمجموع */
    private function orderBlock(array $order): array
    {
        $statuses = config('store.order_statuses');
        $currentStep = (int) ($statuses[$order['status']]['step'] ?? 0);
        $events = $order['events'] ?? [];

        $steps = [];
        foreach ($statuses as $key => $info) {
            if ($info['step'] < 1) {
                continue;
            }
            $at = $events[$key] ?? null;
            $steps[] = [
                'key'     => $key,
                'ar'      => $info['ar'],
                'en'      => $info['en'],
                'at'      => $at ? Carbon::parse($at)->toIso8601String() : null,
                'done'    => $currentStep > 0 && $info['step'] <= $currentStep,
                'current' => $info['step'] === $currentStep,
            ];
        }

        $items = $order['items'] ?? [];

        return [
            'type'       => 'order',
            'id'         => $order['id'],
            'status'     => $order['status'],
            'statusAr'   => $statuses[$order['status']]['ar'] ?? $order['status'],
            'statusEn'   => $statuses[$order['status']]['en'] ?? $order['status'],
            'cancelled'  => $order['status'] === 'cancelled',
            'steps'      => $steps,
            'createdAt'  => $order['createdAt'] ? Carbon::parse($order['createdAt'])->toIso8601String() : null,
            'totalPrice' => $order['totalPrice'],
            'totalItems' => $order['totalItems'],
            'itemsAr'    => implode('، ', array_map(fn ($i) => $i['quantity'] . ' × ' . $i['nameAr'] . ' (' . $i['sizeAr'] . ')', array_slice($items, 0, 4))) . (count($items) > 4 ? '…' : ''),
            'itemsEn'    => implode(', ', array_map(fn ($i) => $i['quantity'] . ' × ' . ($i['nameEn'] ?: $i['nameAr']) . ' (' . ($i['sizeEn'] ?: $i['sizeAr']) . ')', array_slice($items, 0, 4))) . (count($items) > 4 ? '…' : ''),
            'url'        => route('account.orders') . '#order-' . $order['id'],
        ];
    }

    /** "طلب 49" / "#49" / "order 49" */
    private function orderNumberIn(string $message): ?int
    {
        $t = strtr($message, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);

        return preg_match('/(?:#|رقم|طلب(?:ي|يه)?|order)\s*#?\s*(\d{1,9})(?!\d)/u', $t, $m) ? (int) $m[1] : null;
    }

    // ───────────────────────── المرحلة 3: العروض، المقارنة، المكمّل، واتساب، الميزانية ─────────────────────────

    /** كلمات الرسالة بعد التوحيد (لمطابقة كلمة كاملة: "عرض" ≠ "اعرضلي") */
    private function words(string $message): array
    {
        $k = $this->knowledge;

        return preg_split('/[\s\p{P}\p{S}]+/u', $k->normalizeArabic($message), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    }

    /** "أنا تاجر، قديش خصمي؟" → خصم حسابه هو إن كان تجارياً، وإلا النسب العادية وكيف يفتح حساباً تجارياً */
    private function tradeIntent(?User $user, string $message, array $catalog, bool $en): ?array
    {
        $words = $this->words($message);
        $business = $user?->businessProfile;
        $trade = array_intersect($words, ['تاجر', 'التاجر', 'للتاجر', 'تجار', 'التجار', 'للتجار', 'صيدلي', 'الصيدلي', 'للصيدلي', 'صيدلاني', 'صيدليه', 'الصيدليه', 'للصيدليات', 'الصيادله', 'للصيادله', 'جمله', 'الجمله',
            'تجاري', 'التجاري', 'merchant', 'merchants', 'pharmacist', 'pharmacists', 'pharmacy', 'wholesale', 'trade', 'business']);
        $price = array_intersect($words, ['خصم', 'الخصم', 'خصمي', 'بخصم', 'حسم', 'الحسم', 'حسمي', 'نسبه', 'النسبه', 'نسبتي', 'سعر', 'اسعار', 'الاسعار', 'اسعاري', 'عرض', 'عروض', 'discount', 'discounts', 'percent', 'percentage', 'price', 'prices', 'offer', 'offers']);
        $mine = $business && array_intersect($words, ['خصمي', 'حسمي', 'نسبتي', 'اسعاري', 'discount']);
        if (! ($trade && $price) && ! $mine || $this->mentionedCards($message, $catalog)) {
            return null;
        }

        if ($business?->isApproved()) {
            $percent = $business->discountPercent();

            return $this->result(match (true) {
                $percent > 0 && $en => "Your account gets {$percent}% off every product, and the prices you see already include it 💼\nIf a product has a better offer, you get the offer price. The two are not added together.",
                $percent > 0        => "حسابك عليه حسم {$percent}% على كل المنتجات، والأسعار اللي بتشوفها محسوبة فيه 💼\nوإذا نزل عرض أوفر على منتج بتاخد سعر العرض، وما بينجمعوا.",
                $en                 => 'Your business account is active, and you currently buy at the regular prices. Contact us if you have a question about that.',
                default             => 'حسابك التجاري مفعّل، وهلأ بتشتري بالسعر العادي. إذا عندك سؤال عن الخصم تواصل معنا.',
            }, [$this->actions(array_filter([$this->navAction('honey', $user, $this->currentPage), $percent > 0 ? null : $this->whatsappAction()]))]);
        }

        if ($business) {
            return $this->result(
                $en ? 'Your business account is not approved yet, so you see the regular prices. Your discount starts automatically once the store approves it.'
                    : 'حسابك التجاري لسا مو معتمد، فبتشوف الأسعار العادية. أول ما يوافق المتجر بيشتغل خصمك لحاله.',
                [$this->actions(array_filter([$this->navAction('profile', $user, $this->currentPage), $this->whatsappAction()]))]
            );
        }

        $rate = fn (string $type) => (int) round(100 * (float) config("store.business_discounts.{$type}"));

        return $this->result(
            $en ? "Business accounts get a discount on every product: {$rate('pharmacist')}% for pharmacists and {$rate('merchant')}% for merchants 💼\nCreate a business account with your syndicate or commercial register number. The discount starts once the store approves it."
                : "الحساب التجاري إله خصم على كل المنتجات: الصيدلي {$rate('pharmacist')}% والتاجر {$rate('merchant')}% 💼\nافتح حساب تجاري واكتب رقم القيد بالنقابة أو السجل التجاري، وأول ما يوافق المتجر بيشتغل الخصم لحاله.",
            [$this->actions(array_filter([$user ? null : $this->navAction('register', $user, $this->currentPage), $this->whatsappAction()]))]
        );
    }

    /** "شو العرض الملكي؟" → شو هو، وهل موجود هلأ، بدون كشف منتجه */
    private function royalIntent(?User $user, string $message, ?string $page, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['العرض الملكي', 'عرض ملكي', 'العرض المخبى', 'العرض المخفي', 'العرض السري', 'royal offer', 'secret offer', 'hidden offer'])) {
            return null;
        }
        $about = $en ? 'The Royal Offer is our strongest deal: a hidden product at a special price, for a short time only 👑' : 'العرض الملكي أقوى عرض عنا: منتج مخبّى بسعر خاص ولوقت قصير 👑';
        $now = match (true) {
            (bool) $user?->businessProfile?->hasTradePrices() => $en ? 'It is for regular prices. Your trade discount already applies to every product.' : 'هو للأسعار العادية، وإنت خصمك التجاري شغّال على كل المنتجات.',
            $this->catalogService->secretOffer($user) !== null => $en ? 'There is one right now! Break the wax on the Offers page with 3 taps, or shake your phone in the app.' : 'في واحد هلأ! اكسر الشمع بصفحة العروض بـ3 كبسات، أو هزّ جوالك بالتطبيق.',
            default => $en ? 'There is none right now. Check the Offers page from time to time.' : 'هلأ ما في عرض ملكي، طلّ على صفحة العروض كل فترة.',
        };

        return $this->result("{$about}\n{$now}", [$this->actions(array_filter([$this->navAction('offers', $user, $page)]))]);
    }

    /** "شو العروض؟" / "عسل السدر عليه عرض؟" → بطاقات المنتجات التي عليها عرض فعلاً لهذا الزبون */
    private function offersIntent(?User $user, string $message, array $catalog, bool $en): ?array
    {
        $keys = ['عروض', 'العروض', 'عرض', 'العرض', 'عروضات', 'العروضات', 'خصم', 'الخصم', 'خصومات', 'تخفيض', 'تخفيضات', 'تنزيلات',
            'offers', 'offer', 'deals', 'deal', 'discount', 'discounts', 'sale', 'sales', 'promo', 'promotions'];
        if (! array_intersect($keys, $this->words($message))) {
            return null;
        }

        $withOffer = array_values(array_filter($catalog, fn ($p) => $p['offer'] !== null));
        $line = fn ($p) => '• ' . ($en ? $p['nameEn'] : $p['nameAr']) . ': ' . ($en ? "{$p['offer']['maxPercent']}% off" : "حسم {$p['offer']['maxPercent']}%")
            . (! $p['offer']['allSizes'] ? ($en ? ' on ' . implode(', ', $p['offer']['sizesEn']) : ' على ' . implode('، ', $p['offer']['sizesAr'])) : '')
            . (($ends = $en ? $p['offer']['endsEn'] : $p['offer']['endsAr']) ? ' (' . $ends . ')' : '');

        // عن منتج بعينه: هل عليه عرض؟
        $asked = $this->mentionedCards($message, $catalog);
        if ($asked) {
            $on = array_values(array_filter($asked, fn ($p) => $p['offer'] !== null));
            $reply = $on
                ? ($en ? "Yes 🔥\n" : "أيوه، عليه عرض 🔥\n") . implode("\n", array_map($line, $on))
                : ($en ? 'No offer on it right now — here it is with its current prices:' : 'هلأ ما عليه عرض، هاد هو بأسعاره الحالية:');

            return $this->result($reply, $this->cardsBlock($asked, $message));
        }

        if (! $withOffer) {
            $tradeBetter = $user?->businessProfile?->hasTradePrices() && Offer::running()->exists();

            return $this->result(
                $tradeBetter
                    ? ($en ? 'Your trade price is already better than the current offers, so you always get the best price automatically 💼' : 'سعرك التجاري أفضل من العروض الحالية، فإنت دايماً بتاخد الأفضل تلقائياً 💼')
                    : ($en ? 'No offers right now, but here are the best prices:' : 'ما في عروض هلأ، بس فيك تشوف أرخص الأسعار:'),
                [$this->actions([
                    $this->ask('💰 الأرخص بكل حجم', '💰 Cheapest per size', 'شو أرخص عسل بكل حجم؟', 'What is your cheapest honey in each size?'),
                    $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
                ])]
            );
        }

        usort($withOffer, fn ($a, $b) => $b['offer']['maxPercent'] <=> $a['offer']['maxPercent']);
        $shown = array_slice($withOffer, 0, 6);
        $count = count($withOffer);

        return $this->result(
            ($en ? "We have {$count} offer" . ($count > 1 ? 's' : '') . " now 🔥\n" : 'عنا ' . match (true) {
                $count === 1 => 'عرض واحد',
                $count === 2 => 'عرضين',
                $count <= 10 => "{$count} عروض",
                default      => "{$count} عرضاً",
            } . " هلأ 🔥\n")
                . implode("\n", array_map($line, $shown)),
            [
                ['type' => 'products', 'items' => $shown],
                $this->actions(array_filter([
                    $count > 1 ? ['type' => 'add_all', 'labelAr' => '🛒 أضف الكل للسلة', 'labelEn' => '🛒 Add all to cart'] : null,
                    $this->navAction('offers', $user, $this->currentPage),
                ])),
            ]
        );
    }

    /** "شو الفرق بين السدر والجبلي؟" → جدول مقارنة + بطاقات (منتجان أو ثلاثة) */
    private function compareIntent(string $message, array $catalog, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['فرق', 'قارن', 'مقارن', 'احسن', 'افضل', 'ولا ', 'compare', 'difference', 'better', ' vs', 'versus'])) {
            return null;
        }
        $products = $this->preferFullNames($message, array_values(array_filter($catalog, fn ($p) => $this->mentionsName($message, $p['nameAr'], $p['nameEn']))));
        if (count($products) < 2 || count($products) > 3) {
            return null;
        }

        $pick = function (array $specs, array $needles): ?array {
            foreach ($specs as $i => $spec) {
                if ($this->knowledge->containsAny((string) ($spec['label'] ?? ''), $needles)) {
                    return [$i, (string) $spec['text']];
                }
            }

            return null;
        };

        $items = [];
        foreach ($products as $p) {
            $d = $this->details[$p['slug']] ?? ['benefitsAr' => [], 'benefitsEn' => [], 'specsAr' => [], 'specsEn' => []];
            $rows = [];
            foreach ([['taste', 'الطعم', 'Taste', ['طعم', 'مذاق']], ['color', 'اللون', 'Color', ['لون']], ['origin', 'المنشأ', 'Origin', ['مكان', 'منشا', 'مصدر']]] as [$key, $ar, $en_, $needles]) {
                if ($hit = $pick($d['specsAr'], $needles)) {
                    $rows[] = ['key' => $key, 'labelAr' => $ar, 'labelEn' => $en_, 'valueAr' => $hit[1], 'valueEn' => (string) ($d['specsEn'][$hit[0]]['text'] ?? $hit[1])];
                }
            }
            $benefits = array_slice($d['benefitsAr'], 0, 2);
            if ($benefits) {
                $rows[] = ['key' => 'benefits', 'labelAr' => 'أبرز الفوائد', 'labelEn' => 'Top benefits',
                    'valueAr' => implode('، ', array_map(fn ($b) => trim((string) ($b['label'] ?: $b['text'])), $benefits)),
                    'valueEn' => implode(', ', array_map(fn ($i) => trim((string) (($d['benefitsEn'][$i]['label'] ?? '') ?: ($d['benefitsEn'][$i]['text'] ?? ''))), array_keys($benefits)))];
            }
            $available = array_filter($p['variants'], fn ($v) => $v['status'] === 'available');
            $from = $available ? min(array_column($available, 'price')) : null;
            $rows[] = ['key' => 'price', 'labelAr' => 'السعر', 'labelEn' => 'Price',
                'valueAr' => $from !== null ? 'من ' . number_format($from) . ' ل.ج · ' . count($available) . ' أحجام' : 'غير متوفر حالياً',
                'valueEn' => $from !== null ? 'from ' . number_format($from) . ' SYP · ' . count($available) . ' sizes' : 'Currently unavailable'];
            $items[] = ['slug' => $p['slug'], 'nameAr' => $p['nameAr'], 'nameEn' => $p['nameEn'], 'image' => $p['image'], 'url' => $p['url'], 'rows' => $rows];
        }

        $names = implode($en ? ' vs ' : ' و', array_map(fn ($p) => $en ? $p['nameEn'] : $p['nameAr'], $products));

        return $this->result(
            ($en ? "Quick comparison: {$names} 👇" : "مقارنة سريعة بين {$names} 👇") . $this->compareNeedLine($message, $products, $en),
            [
                ['type' => 'compare', 'items' => $items],
                ['type' => 'products', 'items' => $products],
                $this->actions([
                    $this->ask('💡 أيهم بتنصحني؟', '💡 Which do you recommend?', 'أي واحد بتنصحني فيه بين ' . implode(' و', array_column($products, 'nameAr')) . '؟', 'Which one do you recommend between ' . implode(' and ', array_column($products, 'nameEn')) . '?'),
                ]),
            ]
        );
    }

    /** "أيهما أحسن للمناعة؟" → أي منتج فوائده المكتوبة بتذكر هالحاجة (فاضي إذا ما ذكر حاجة) */
    private function compareNeedLine(string $message, array $products, bool $en): string
    {
        $k = $this->knowledge;
        $words = array_merge(...array_values(array_filter(self::NEEDS, fn ($w) => $k->containsAny($message, $w))) ?: [[]]);
        if (! $words) {
            return '';
        }
        $match = array_values(array_filter($products, function ($p) use ($k, $words) {
            $d = $this->details[$p['slug']] ?? [];
            $text = implode(' ', array_map(fn ($b) => ($b['label'] ?? '') . ' ' . ($b['text'] ?? ''), array_merge($d['benefitsAr'] ?? [], $d['benefitsEn'] ?? [])));

            return $k->containsAny($text, $words);
        }));
        if (! $match) {
            return '';
        }
        $names = implode($en ? ' and ' : ' و', array_map(fn ($p) => $en ? $p['nameEn'] : $p['nameAr'], $match));

        return "\n" . (count($match) === count($products)
            ? ($en ? 'The listed benefits of all of them cover what you need, so choose by taste and price.' : 'كلهم فوائدهم المكتوبة بتناسب طلبك، فاختار حسب الطعم والسعر.')
            : ($en ? "Going by the listed benefits, the better fit is: {$names}." : "حسب الفوائد المكتوبة، الأنسب لطلبك: {$names}."));
    }

    /** "شو بيمشي مع عسل السدر؟" → مكمّلات من الفئة الأخرى (بعد الإضافة للسلة، بزر) */
    private function pairIntent(string $message, array $catalog, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['بيمشي مع', 'يمشي مع', 'بيناسب مع', 'يناسب مع', 'بتنصحني معه', 'معه شو', 'goes with', 'goes well with', 'pair with', 'pairs with'])) {
            return null;
        }
        $base = $this->mentionedCards($message, $catalog)[0] ?? null;
        if (! $base) {
            return null;
        }

        $order = $base['category'] === CatalogService::HONEY ? self::PAIR_WITH_HONEY : self::PAIR_WITH_HIVE;
        $picks = [];
        foreach ($order as $slug) {
            $p = $catalog[$slug] ?? null;
            if ($p && $p['slug'] !== $base['slug'] && array_filter($p['variants'], fn ($v) => $v['status'] === 'available')) {
                $picks[] = $p;
            }
            if (count($picks) === 2) {
                break;
            }
        }
        if (! $picks) {
            return null;
        }

        $baseName = $en ? $base['nameEn'] : $base['nameAr'];
        $names = implode($en ? ' or ' : ' أو ', array_map(fn ($p) => $en ? $p['nameEn'] : $p['nameAr'], $picks));

        return $this->result(
            $en ? "{$names} go beautifully with {$baseName} 🍯🐝" : "مع {$baseName} بيمشي كتير حلو {$names} 🍯🐝",
            $this->cardsBlock($picks, '')
        );
    }

    /** "بدي احكي مع حدا" → زر واتساب برسالة جاهزة فيها ملخص المحادثة والسلة (الزبون يرسلها بنفسه) */
    private function handoffIntent(?User $user, string $message, array $history, array $cartView, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['احكي مع حدا', 'احكي مع شخص', 'احكي مع موظف', 'موظف', 'خدمه العملاء', 'خدمة العملاء', 'انسان حقيقي', 'تواصل معكم',
            'رقمكم', 'واتساب', 'whatsapp', 'human', 'real person', 'agent', 'customer service', 'talk to someone', 'contact you'])) {
            return null;
        }
        $whatsapp = $this->whatsappSummary($user, $history, $cartView, 'بحب احكي مع حدا من فريقكم.');
        if (! $whatsapp) {
            return null;
        }

        return $this->result(
            $en ? 'Sure! Tap to message our team on WhatsApp — I prepared a summary of our chat and your cart for you:' : 'أكيد! اكبس لتحكي مع فريقنا على واتساب — جهزتلك ملخص محادثتنا وسلتك بالرسالة:',
            [$this->actions([$whatsapp])]
        );
    }

    /** "خدمتكم سيئة" / "طلبي تأخر" → اعتذار + آخر طلب شغّال + واتساب والشكوى مكتوبة جاهزة */
    private function complaintIntent(?User $user, string $message, array $history, array $cartView, ?string $page, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['شكوى', 'اشتكي', 'خدمتكم سيئة', 'خدمة سيئة', 'خدمتكم زفت', 'تأخرتو', 'تأخرتم', 'طلبي تأخر', 'طلبي متأخر', 'تأخر طلبي', 'تأخر الطلب', 'الطلب تأخر',
            'ما وصل طلبي', 'ما وصلني', 'طلبي ما وصل', 'لسا ما وصل', 'وصل مكسور', 'وصلني مكسور', 'وصل ناقص', 'وصلني ناقص', 'وصلني غلط',
            'complaint', 'complain', 'bad service', 'terrible service', 'order is late', 'order late', "hasn't arrived", 'not arrived', 'never arrived', 'arrived broken', 'wrong item'])) {
            return null;
        }

        $order = null;
        if ($user) {
            try {
                $orders = collect($this->orders->forUser($user, 20)->items());
                $number = $this->orderNumberIn($message);
                $order = $number ? $orders->firstWhere('id', $number) : $orders->first(fn ($o) => $o['status'] !== 'cancelled');
            } catch (\Throwable $e) {
                Log::warning('Chatbot: orders unavailable for complaint. ' . $e->getMessage());
            }
        }
        $whatsapp = $this->whatsappSummary($user, [['role' => 'user', 'text' => $message]], ['lines' => []], $order ? "بخصوص طلبي رقم {$order['id']}." : 'بحب حدا من فريقكم يساعدني.');

        return $this->result(
            ($en ? "I'm really sorry about that 🙏" : 'حقك علينا، منعتذر منك كتير 🙏')
            . ($order ? ($en ? " This is your order #{$order['id']}." : " هاد طلبك #{$order['id']}.") : '')
            . ($whatsapp ? ($en ? "\nTap below and our team will follow up with you directly. Your message is ready:" : "\nاكبس تحت وفريقنا بيتابع معك مباشرة، ورسالتك جاهزة:") : ''),
            [
                $order ? $this->orderBlock($order) : null,
                $this->actions(array_filter([$whatsapp, $this->navAction('orders', $user, $page)])),
            ]
        );
    }

    /** زر واتساب برسالة جاهزة: اسم الزبون وآخر أسئلته وسلته (null إذا ما في رقم واتساب) */
    private function whatsappSummary(?User $user, array $history, array $cartView, string $closing): ?array
    {
        $phone = config('services.whatsapp.phone');
        if (! $phone) {
            return null;
        }

        $lines = [$user ? 'مرحباً 🌼 أنا ' . $user->full_name . ($user->phone ? ' (' . $user->phone . ')' : '') . '.' : 'مرحباً 🌼'];
        $asked = array_slice(array_values(array_filter($history, fn ($t) => ($t['role'] ?? '') === 'user')), -3);
        if ($asked) {
            $lines[] = 'كنت عم اسأل مساعد الموقع عن:';
            foreach ($asked as $t) {
                $lines[] = '• ' . mb_substr(trim((string) $t['text']), 0, 140, 'UTF-8');
            }
        }
        if ($cartView['lines']) {
            $lines[] = 'سلتي: ' . implode('، ', array_map(fn ($l) => "{$l['qty']} × {$l['nameAr']} ({$l['sizeAr']})", $cartView['lines']))
                . ' — المجموع ' . number_format($cartView['total']) . ' ل.ج';
        }
        $lines[] = $closing;

        return ['type' => 'link', 'url' => 'https://wa.me/' . $phone . '?text=' . rawurlencode(implode("\n", $lines)), 'labelAr' => '💬 كمّل على واتساب', 'labelEn' => '💬 Continue on WhatsApp'];
    }

    /** "بحدود 10,000" / "ميزانيتي 5 آلاف" / "under 3000" → رقم الميزانية (≥ 100) */
    public function budgetIn(string $message): ?int
    {
        $t = $this->knowledge->normalizeArabic(strtr($message, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9', '٬' => ',']));
        if (! preg_match('/(?:بحدود|حدود|ميزانيتي|ميزانيه|ميزانية|تحت|اقل من|ما يتجاوز|ما بدي ادفع اكتر من|لحد|بسعر|budget|under|up to|around|max|below)\s*(?:ال)?\s*([\d,\.]+)\s*(الف|آلاف|الاف|k|thousand)?/u', $t, $m)) {
            return null;
        }
        $n = (float) str_replace(',', '', $m[1]);
        if (! empty($m[2])) {
            $n *= 1000;
        }

        return $n >= 100 ? (int) round($n) : null;
    }

    /** أكبر حجم متوفر ضمن الميزانية (أو null إن لم يوجد) */
    private function withinBudget(array $card, int $budget): ?array
    {
        $affordable = array_values(array_filter($card['variants'], fn ($v) => $v['status'] === 'available' && $v['price'] <= $budget));
        if (! $affordable) {
            return null;
        }
        $current = $card['preselect'] ? collect($affordable)->firstWhere('id', $card['preselect']['variantId']) : null;
        $variant = $current ?? collect($affordable)->sortByDesc('price')->first();
        $qty = $card['preselect']['qty'] ?? 1;
        $card['preselect'] = ['variantId' => $variant['id'], 'qty' => max(1, min($qty, (int) floor($budget / max(1, $variant['price'])), (int) $variant['stock']))];

        return $card;
    }

    /** منتجات تذكر فوائدها حاجة الزبون (سعال، طاقة، مناعة...) — تلميح للنموذج يبدأ بها */
    private function needsHint(string $message): ?string
    {
        $k = $this->knowledge;
        $needs = array_keys(array_filter(self::NEEDS, fn ($words) => $k->containsAny($message, $words)));
        if (! $needs || ! $this->details) {
            return null;
        }

        $hits = [];
        foreach ($this->details as $slug => $d) {
            $text = implode(' ', array_map(fn ($b) => ($b['label'] ?? '') . ' ' . ($b['text'] ?? ''), array_merge($d['benefitsAr'], $d['benefitsEn'])));
            foreach ($needs as $need) {
                if ($k->containsAny($text, self::NEEDS[$need])) {
                    $hits[$slug] = true;
                }
            }
        }

        return $hits ? implode(', ', array_slice(array_keys($hits), 0, 6)) : null;
    }

    // ───────────────────────── المرحلة 5: ساعدني اختار، إعادة الطلب، تعديل الكمية ─────────────────────────

    /** "ساعدني اختار" → 3 أسئلة بأزرار؛ كل زر بيحمل اختيارات الزبون (pick) لحتى آخر خطوة */
    private function pickerIntent(string $message, ?array $pick, array $catalog, bool $en): ?array
    {
        $start = $this->knowledge->containsAny($message, ['ساعدني اختار', 'ساعدني بالاختيار', 'ساعدني اختار عسل', 'ما بعرف شو اختار', 'ما بعرف شو اخد', 'محتار شو اخد',
            'help me choose', 'help me pick', 'not sure what to choose']);
        if ($pick === null && ! $start) {
            return null;
        }

        $pick = array_filter(array_intersect_key((array) $pick, ['who' => 1, 'need' => 1, 'budget' => 1]));
        $who = isset(self::PICK_WHO[$pick['who'] ?? '']) ? $pick['who'] : null;
        $need = $who && isset(self::PICK_NEED[$pick['need'] ?? '']) ? $pick['need'] : null;
        $budget = $need && isset(self::PICK_BUDGET[$pick['budget'] ?? '']) ? $pick['budget'] : null;

        $options = fn (array $list, string $key, array $base) => $this->actions(array_map(
            fn ($value, $labels) => ['type' => 'ask', 'labelAr' => $labels[0], 'labelEn' => $labels[1], 'text' => $labels[0], 'textEn' => $labels[1], 'pick' => $base + [$key => $value]],
            array_keys($list), $list
        ));

        if (! $who) {
            return $this->result(
                $en ? "Sure! 3 quick questions and I'll find the best match 🍯\n1️⃣ Who is the honey for?" : "تكرم! 3 أسئلة سريعة وبطلعلك الأنسب 🍯\n1️⃣ لمين العسل؟",
                [$options(self::PICK_WHO, 'who', [])]
            );
        }
        if (! $need) {
            return $this->result($en ? '2️⃣ What do you want it for most?' : '2️⃣ لشو بدك ياه أكتر شي؟', [$options(self::PICK_NEED, 'need', ['who' => $who])]);
        }
        if (! $budget) {
            return $this->result($en ? '3️⃣ Roughly how much per jar?' : '3️⃣ قديش ميزانيتك تقريباً للعبوة؟', [$options(self::PICK_BUDGET, 'budget', ['who' => $who, 'need' => $need])]);
        }

        return $this->pickResult($who, $need, $budget, $catalog, $en);
    }

    /** نتيجة ساعدني اختار: منتجات فوائدها بتطابق الحاجة، مناسبة للشخص، وضمن الميزانية */
    private function pickResult(string $who, string $need, string $budgetKey, array $catalog, bool $en): array
    {
        $k = $this->knowledge;
        $max = self::PICK_BUDGET[$budgetKey][2];
        $harsh = ['مرار', 'حار', 'لاذع', 'لسعه'];
        $scored = [];
        foreach ($catalog as $slug => $p) {
            $d = $this->details[$slug] ?? [];
            $benefits = implode(' ', array_map(fn ($b) => ($b['label'] ?? '') . ' ' . ($b['text'] ?? ''), array_merge($d['benefitsAr'] ?? [], $d['benefitsEn'] ?? [])));
            $taste = (string) (collect($d['specsAr'] ?? [])->firstWhere('label', 'الطعم')['text'] ?? '');
            $honey = $p['category'] === CatalogService::HONEY;

            if ($need === 'taste') {
                if (! $honey) {
                    continue;
                }
                $score = ($k->containsAny($taste, ['خفيف', 'معتدل', 'متوازن', 'عذب', 'ناعم', 'منعش']) ? 10 : 2) - ($k->containsAny($taste, ['قوي', ...$harsh]) ? 6 : 0);
            } else {
                $score = $k->containsAny($benefits, self::NEEDS[$need]) ? 20 : 0;
            }
            if ($who === 'kids') {
                // منتجات الخلية عليها تنبيهات للأطفال، والأعسال المرّة أو الحارة ما بتناسبهم
                if (! $honey || $k->containsAny($taste, $harsh)) {
                    continue;
                }
                $score += $k->containsAny($benefits, ['اطفال', 'children', 'kids']) ? 15 : 0;
            }
            if ($who === 'gift') {
                $score += ($honey ? 4 : 0) + min(8, (int) round(($this->minPrice($p) ?? 0) / 1000));   // الأفخم أولاً
            }
            if ($who === 'family' && $honey) {
                $score += 3;
            }
            if ($score <= 0) {
                continue;
            }
            $card = $max ? $this->withinBudget($p, $max) : $this->withPreselect($p, 500, null);
            if ($card && $this->minPrice($card) !== null) {
                $scored[] = [$score, $card];
            }
        }
        usort($scored, fn ($a, $b) => $b[0] <=> $a[0]);
        $cards = array_map(fn ($row) => $row[1], array_slice($scored, 0, 3));

        $summary = implode(' · ', [self::PICK_WHO[$who][$en ? 1 : 0], self::PICK_NEED[$need][$en ? 1 : 0], self::PICK_BUDGET[$budgetKey][$en ? 1 : 0]]);
        $again = ['type' => 'ask', 'labelAr' => '🔄 اختيار من جديد', 'labelEn' => '🔄 Start over', 'text' => 'ساعدني اختار', 'textEn' => 'Help me choose'];
        if (! $cards) {
            return $this->result(
                $en ? "I couldn't find a match for ({$summary}) right now 🙈 Try a different budget or need:" : "ما لقيت شي بيناسب ({$summary}) هلق 🙈 جرّب ميزانية أو حاجة تانية:",
                [$this->actions([$again, $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?')])]
            );
        }

        $lines = [$en ? "Based on your choices ({$summary}), these suit you best 👇" : "حسب اختياراتك ({$summary})، هدول الأنسب إلك 👇"];
        if ($who === 'kids') {
            $lines[] = $en ? '🍼 Reminder: honey is not for babies under one year old.' : '🍼 تذكير: العسل مو للأطفال تحت عمر السنة.';
        }

        $compare = count($cards) > 1
            ? $this->ask('⚖️ قارن بين أول اتنين', '⚖️ Compare the top two', 'شو الفرق بين ' . $cards[0]['nameAr'] . ' و' . $cards[1]['nameAr'] . '؟', 'What is the difference between ' . $cards[0]['nameEn'] . ' and ' . $cards[1]['nameEn'] . '?')
            : null;

        return $this->result(implode("\n", $lines), [
            ['type' => 'products', 'items' => $cards],
            $this->actions(array_filter([$compare, $again])),
        ]);
    }

    /** "رجّعلي طلبي الماضي" → نفس منتجات آخر طلب بنفس الكميات، وزر واحد يرجّعها كلها للسلة */
    private function reorderIntent(?User $user, string $message, array $catalog, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['طلبي الماضي', 'طلبي السابق', 'طلبي القديم', 'نفس طلبي', 'نفس الطلب', 'رجعلي طلبي', 'رجعلي اخر طلب', 'عيدلي طلبي',
            'كررلي طلبي', 'كرر طلبي', 'اعيد طلبي', 'متل اخر مره', 'زي اخر مره', 'نفس المره الماضيه', 'reorder', 're-order', 'repeat my order', 'order again', 'same as last time'])) {
            return null;
        }
        if (! $user) {
            return $this->result(
                $en ? 'Log in first and I will refill your cart with your last order 👇' : 'سجّل دخول أول وبرجّعلك طلبك الماضي عالسلة 👇',
                [$this->actions([$this->loginAction($this->currentPage ?: '/')])]
            );
        }

        $orders = $this->orders->forUser($user, 5)->items();
        $order = collect($orders)->first(fn ($o) => $o['status'] !== 'cancelled' && ! empty($o['items'])) ?? ($orders[0] ?? null);
        if (! $order) {
            return $this->result(
                $en ? "You don't have a previous order yet. Shall I suggest something? 🍯" : 'ما عندك طلب سابق لسا. بتحب اقترحلك شي؟ 🍯',
                [$this->actions([$this->ask('🎯 ساعدني اختار', '🎯 Help me choose', 'ساعدني اختار', 'Help me choose')])]
            );
        }

        $byVariant = [];
        foreach ($catalog as $p) {
            foreach ($p['variants'] as $v) {
                $byVariant[$v['id']] = [$p, $v];
            }
        }
        $cards = [];
        $missing = [];
        foreach ($order['items'] as $item) {
            [$p, $v] = $byVariant[$item['variantId'] ?? 0] ?? [null, null];
            if (! $p || $v['status'] !== 'available') {
                $missing[] = $en ? trim(($item['nameEn'] ?: $item['nameAr']) . ' (' . ($item['sizeEn'] ?: $item['sizeAr']) . ')') : trim($item['nameAr'] . ' (' . $item['sizeAr'] . ')');
                continue;
            }
            $p['preselect'] = ['variantId' => $v['id'], 'qty' => max(1, min((int) $item['quantity'], (int) $v['stock'], 99))];
            $cards[] = $p;
        }

        $date = $order['createdAt'] ? Carbon::parse($order['createdAt'])->locale($en ? 'en' : 'ar')->translatedFormat('j F') : '';
        $reply = $cards
            ? ($en
                ? "This is your order #{$order['id']}" . ($date ? " ({$date})" : '') . ". I prepared the same items and quantities 👇 Tap «Add it all» to refill your cart."
                : "هاد طلبك #{$order['id']}" . ($date ? " ({$date})" : '') . '. جهزتلك نفس المنتجات بنفس الكميات 👇 اكبس «رجّع الطلب للسلة» وبيتعبّى كله.')
            : ($en ? "The items of order #{$order['id']} aren't available right now." : "منتجات طلبك #{$order['id']} مو متوفرة هلق.");
        if ($missing) {
            $reply .= "\n⚠️ " . ($en ? 'Not available now: ' : 'مو متوفر هلق: ') . implode($en ? ', ' : '، ', $missing);
        }

        return $this->result($reply, $cards ? [
            ['type' => 'products', 'items' => array_slice($cards, 0, 8)],
            $this->actions([['type' => 'add_all', 'labelAr' => '🔁 رجّع الطلب للسلة', 'labelEn' => '🔁 Add it all to cart']]),
        ] : [$this->actions([$this->ask('🎯 ساعدني اختار', '🎯 Help me choose', 'ساعدني اختار', 'Help me choose')])]);
    }

    /** "خليهن 3" / "زيد وحدة من السدر" / "نقّص الكينا" → تعديل كمية بالسلة (بيتنفذ بالمتصفح فوراً) */
    private function qtyIntent(string $message, array $cartView, array $catalog, bool $en): ?array
    {
        $lines = $cartView['lines'];
        if (! $lines) {
            return null;
        }
        $k = $this->knowledge;
        $words = $this->words($message);
        $dec = (bool) array_intersect($words, ['نقص', 'نقصلي', 'نقصي', 'قلل', 'قللي', 'خفف', 'خففلي'])
            || $k->containsAny($message, ['شيل وحده', 'شيل واحد', 'شيلي وحده', 'وحده اقل', 'one less', 'decrease', 'reduce']);
        $inc = ! $dec && ((bool) array_intersect($words, ['زيد', 'زيدلي', 'زيدي', 'زود', 'زودلي'])
            || $k->containsAny($message, ['كمان وحده', 'كمان واحد', 'وحده كمان', 'واحد كمان', 'one more', 'increase', 'add another']));
        $set = ! $dec && ! $inc && ((bool) array_intersect($words, ['خلي', 'خليه', 'خليها', 'خليهن', 'خليهم', 'خليلي'])
            || $k->containsAny($message, ['غير الكميه', 'عدل الكميه', 'غيرلي الكميه', 'عدللي الكميه', 'make it', 'set it to', 'change the quantity', 'change quantity', 'quantity to']));
        if (! $dec && ! $inc && ! $set) {
            return null;
        }
        $n = $this->countIn($message);
        if ($set && $n === null) {
            return null;
        }

        $targets = $this->linesMentioned($message, $lines);
        if (! $targets) {
            // ذكر منتج مو بالسلة: مو تعديل كمية (ممكن بدو يضيفه)
            if ($this->mentionedCards($message, $catalog)) {
                return null;
            }
            if (count($lines) > 1) {
                return $this->result(
                    $en ? 'Which item should I change?' : 'أي منتج بدك عدّل كميته؟',
                    [$this->actions(array_map(fn ($l) => [
                        'type' => 'ask',
                        'labelAr' => $l['nameAr'] . ' (' . $l['sizeAr'] . ') · ' . $l['qty'], 'labelEn' => $l['nameEn'] . ' (' . $l['sizeEn'] . ') · ' . $l['qty'],
                        'text' => $message . ' ' . $l['nameAr'] . ' ' . $l['grams'] . ' غرام', 'textEn' => $message . ' ' . $l['nameEn'] . ' ' . $l['grams'] . 'g',
                    ], array_slice($lines, 0, 6)))]
                );
            }
            $targets = $lines;
        }

        $line = $targets[0];
        $name = $en ? $line['nameEn'] . ' (' . $line['sizeEn'] . ')' : $line['nameAr'] . ' (' . $line['sizeAr'] . ')';
        $wanted = max(0, $set ? $n : $line['qty'] + ($inc ? 1 : -1) * ($n ?? 1));
        $qty = min($wanted, $line['stock'], 99);
        if ($qty === $line['qty']) {
            return $this->result(
                $wanted > $line['stock']
                    ? ($en ? "{$name}: you already have all {$line['stock']} in stock 🙂" : "{$name}: عندك كل الكمية المتوفرة ({$line['stock']}) 🙂")
                    : ($en ? "{$name} is already {$qty} in your cart." : "{$name} أصلاً كميته {$qty} بالسلة."),
                [$this->actions([['type' => 'open_cart', 'labelAr' => '🛒 شوف السلة', 'labelEn' => '🛒 View cart']])]
            );
        }

        // السلة بعد التعديل (للعرض؛ المتصفح بيطبق التعديل نفسه)
        $after = [];
        foreach ($lines as $l) {
            if ($l['variantId'] === $line['variantId']) {
                if ($qty === 0) {
                    continue;
                }
                $l['qty'] = $qty;
                $l['lineTotal'] = $l['price'] * $qty;
            }
            $after[] = $l;
        }
        $view = ['lines' => $after, 'count' => array_sum(array_column($after, 'qty')), 'total' => array_sum(array_column($after, 'lineTotal')), 'savings' => 0];

        $reply = $qty === 0
            ? ($en ? "🗑️ Removed {$name} from your cart." : "🗑️ شلت {$name} من السلة.")
            : ($en ? "✅ {$name} is now {$qty}" : "✅ صارت كمية {$name}: {$qty}") . ($wanted > $qty ? ($en ? " (that's all we have in stock)." : ' (هاد كل المتوفر).') : '.');

        return $this->result($reply, [
            ['type' => 'cart_set', 'variantId' => $line['variantId'], 'qty' => $qty],
            $after ? ['type' => 'cart'] + $view : null,
            $this->actions($after
                ? [['type' => 'open_cart', 'labelAr' => '🛒 افتح السلة', 'labelEn' => '🛒 Open cart'], ['type' => 'checkout', 'labelAr' => '✅ أكمل الطلب', 'labelEn' => '✅ Checkout']]
                : [$this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?')]),
        ]);
    }

    /**
     * "كمّل الطلب" / "بدي اطلب" → بطاقة إتمام الطلب جوّا الشات (العنوان والدفع والتأكيد بالمتصفح،
     * بنفس نظام طلب السلة). الزائر بيسجّل دخول أول.
     */
    private function checkoutIntent(?User $user, string $message, array $cartView, array $catalog, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['اكمل الطلب', 'كمل الطلب', 'كملي الطلب', 'اتمام الطلب', 'اتمم الطلب', 'تمم الطلب', 'ثبت الطلب', 'ثبتلي الطلب',
            'اكد الطلب', 'بدي اطلب', 'بدي اكمل', 'جاهز اطلب', 'اطلب هلق', 'checkout', 'check out', 'place the order', 'place my order', 'complete my order', 'complete the order'])) {
            return null;
        }
        // "بدي اطلب عسل سدر" = إضافة منتج، مو إتمام الطلب
        if ($this->mentionedCards($message, $catalog)) {
            return null;
        }
        if (! $cartView['lines']) {
            return $this->result(
                $en ? 'Your cart is empty for now. Shall I help you choose? 🍯' : 'سلتك فاضية لسا. بتحب ساعدك تختار؟ 🍯',
                [$this->actions([
                    $this->ask('🎯 ساعدني اختار', '🎯 Help me choose', 'ساعدني اختار', 'Help me choose'),
                    $this->navAction('honey', $user, $this->currentPage),
                ])]
            );
        }
        if (! $user) {
            return $this->result(
                $en ? 'To place the order, log in first. You will come back here with the same cart 👇' : 'لتكمّل الطلب سجّل دخول أول، وبترجع لهون والسلة متل ما هي 👇',
                [$this->actions([$this->loginAction($this->currentPage ?: '/')])]
            );
        }

        return $this->result(
            $en ? '🧾 Review your order, choose the address and payment, then confirm 👇' : '🧾 راجع طلبك، واختار العنوان وطريقة الدفع، وأكّد 👇',
            [['type' => 'checkout']]
        );
    }

    /** العدد المطلوب بتعديل الكمية: "3" / "تلاتة" / "وحدة" (بعد تجاهل الأحجام متل 500 غرام) */
    private function countIn(string $message): ?int
    {
        $t = $this->knowledge->normalizeArabic(strtr($message, ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']));
        $t = preg_replace('/(?<!\d)\d+\s*(?:غ|غرام|غم|g|gr|gram|grams|كيلو|kg)(?=$|[\s\p{P}])/u', ' ', $t) ?? $t;
        $t = preg_replace('/(?<!\d)(?:30|50|100|125|250|500|1000)(?!\d)/u', ' ', $t) ?? $t;
        if (preg_match('/(?<!\d)(\d{1,2})(?!\d)/u', $t, $m)) {
            return (int) $m[1];
        }
        if ($q = $this->qtyIn($message)) {
            return $q;
        }
        if (array_intersect($this->words($message), ['وحده', 'واحد', 'وحدة', 'one'])) {
            return 1;
        }
        if (array_intersect($this->words($message), ['صفر', 'zero'])) {
            return 0;
        }

        return null;
    }

    // ───────────────────────── السلة ─────────────────────────

    /** "فضّي السلة" / "شيل الكل" → زر واحد بضغطتين بيفرّغ السلة (بالمتصفح) */
    private function clearCartIntent(string $message, array $cartView, bool $en): ?array
    {
        if (! $this->knowledge->containsAny($message, ['فضي السله', 'فضيلي السله', 'فضي سلتي', 'فرغ السله', 'فرغلي السله', 'فرغ سلتي', 'تفريغ السله', 'افرغ السله', 'امسح السله', 'احذف السله', 'امسح سلتي',
            'شيل الكل', 'احذف الكل', 'امسح الكل', 'شيل كل شي', 'احذف كل شي', 'empty my cart', 'empty the cart', 'clear my cart', 'clear the cart', 'remove everything', 'remove all'])) {
            return null;
        }
        if (! $cartView['lines']) {
            return $this->result($en ? 'Your cart is already empty 🙂' : 'سلتك أصلاً فاضية 🙂', [$this->actions([
                $this->ask('🎯 ساعدني اختار', '🎯 Help me choose', 'ساعدني اختار', 'Help me choose'),
            ])]);
        }

        return $this->result(
            $en ? 'This will remove everything in your cart. Tap, then tap again to confirm:' : 'هيك بينشال كل شي بالسلة. اكبس الزر، وبعدين اكبس مرة تانية للتأكيد:',
            [
                ['type' => 'cart'] + $cartView,
                $this->actions([
                    ['type' => 'clear_cart', 'labelAr' => '🗑️ فضّي السلة', 'labelEn' => '🗑️ Empty the cart'],
                    ['type' => 'open_cart', 'labelAr' => '🛒 افتح السلة', 'labelEn' => '🛒 Open cart'],
                ]),
            ]
        );
    }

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
                'stock'     => (int) $variant['stock'],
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
            return $this->fallback($knowledge, $message, $catalog, $en);
        }

        $messages = [['role' => 'system', 'content' => $this->systemPrompt($user, $message, $cartView, $page, $knowledge, $en)]];
        foreach (array_slice($history, -8) as $turn) {
            $text = trim((string) ($turn['text'] ?? ''));
            if ($text !== '') {
                $messages[] = ['role' => ($turn['role'] ?? '') === 'user' ? 'user' : 'assistant', 'content' => mb_substr($text, 0, 700, 'UTF-8')];
            }
        }
        $messages[] = ['role' => 'user', 'content' => $message];

        $started = microtime(true);
        try {
            $response = Http::withToken($apiKey)
                ->connectTimeout(8)
                ->timeout(20)
                ->retry([400, 1500], when: function ($exception) use ($started) {
                    // Gemini مشغول (503) بيرد بسرعة فمنجرّب كمان؛ أما إذا طوّل فالرد الاحتياطي أحسن من الانتظار
                    if (microtime(true) - $started > 8) {
                        return false;
                    }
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

                return $this->fallback($knowledge, $message, $catalog, $en);
            }

            $content = trim((string) data_get($response->json(), 'choices.0.message.content', ''));
            if ($content === '') {
                return $this->fallback($knowledge, $message, $catalog, $en);
            }

            return $this->fromModel($content, $message, $catalog);
        } catch (\Throwable $e) {
            Log::error('Chatbot LLM exception: ' . $e->getMessage());

            return $this->fallback($knowledge, $message, $catalog, $en);
        }
    }

    private function systemPrompt(?User $user, string $message, array $cartView, ?string $page, array $knowledge, bool $en): string
    {
        $storeName = (string) data_get($knowledge, 'store_name', 'متجر العسل');
        $context = $this->knowledge->buildRelevantKnowledge($knowledge, $message, 16000);

        $who = 'زائر غير مسجّل دخول (يستطيع الإضافة للسلة، ويسجّل الدخول عند إتمام الطلب).';
        if ($user) {
            $who = 'زبون مسجّل باسم ' . $user->first_name . '.';
            $business = $user->businessProfile;
            if ($business) {
                $pct = $business->discountPercent();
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
            . "5. للتوصية حسب الحاجة استخدم فوائد المنتجات المكتوبة فقط، اقترح 2-3 منتجات مختلفة (إلا إذا كان منتج واحد فقط مناسباً)، ولا تكتب عبارات مثل «ليست نصيحة طبية» (مكتوبة أصلاً بالصفحة).\n"
            . "6. لا تقترح حجماً نفدت كميته أو غير متوفر: إذا طلبه الزبون قل أولاً إنه غير متوفر ثم اذكر الأحجام المتوفرة، ولا تقل إنه يستطيع إضافته. للهدية ابدأ بالأفخم الأقرب للميزانية. كن موجزاً ودوداً (جملتان أو ثلاث)، ادخل بالجواب مباشرة بدون «أهلاً بك» أو تحية في كل رد، وبلا علامات **.\n"
            . "7. اكتب بلغة الزبون: العربية افتراضياً، والإنكليزية إن كتب بالإنكليزية. إن كتب العربية بأحرف لاتينية (مثل: shu fi 3asal) فرد بالأحرف العربية. بالعربية اكتب بلهجة سورية بسيطة ومهذبة (مثل: عنا، فيك، بتلاقي، هلق)، لا بالفصحى.\n"
            . "8. الصحة: لا تقل إن منتجاً يعالج أو يشفي أو آمن لمرض. قل «معروف إنه بيساعد» فقط. لمريض السكري: العسل يرفع سكر الدم، فلا تقترح أي منتج (products فارغة) وانصحه أن يسأل طبيبه أولاً. السرطان والأورام والأمراض الخطيرة: لا تذكر أي منتج أو فائدة لها أبداً، وانصحه بطبيبه. الحامل والمرضع ومن عنده حساسية أو مرض مزمن: يسأل طبيبه أولاً. لا عسل أبداً تحت عمر السنة.\n"
            . "9. لا تؤكد التوصيل لمدينة محددة، ولا تقل إننا نوصل لكل المحافظات (هذه معلومة غير موجودة): قل إن المتجر يؤكد التوصيل لمنطقته والموعد بعد الطلب. رسوم التوصيل لكل محافظة مكتوبة في بيانات المتجر: اذكر رسوم محافظته كما هي، ولا تخترع رقماً لمحافظة غير مذكورة.\n"
            . "10. quick_replies أسئلة متابعة مفيدة، ولا تكرر فيها أسماء المنتجات الموجودة في products. لا تقترح سؤالاً لا جواب له في بيانات المتجر.\n\n"
            . "أعد ردك بصيغة JSON فقط، بدون أي نص خارجه، بهذا الشكل:\n"
            . '{"reply": "نص الرد", "products": [{"slug": "sidr-honey", "grams": 500, "qty": 2}], "quick_replies": ["خيار قصير"], "navigate": null}' . "\n"
            . "products فارغة [] إن لم تذكر منتجاً محدداً (حد أقصى 4). grams و qty قيمتها null إن لم تُذكر. quick_replies حتى 3 خيارات قصيرة يضغطها الزبون كرسالة، أو [].\n"
            . "navigate: إذا كان مفيداً أن تقترح صفحة، ضع واحداً فقط من: orders, addresses, profile, honey, hive, offers, home, about, app, login, register, cart, checkout (وإلا null). يظهر للزبون زر، ولا تنقله بنفسك.\n\n"
            . "عن الزبون: {$who}\n"
            . "سلته الحالية: {$cartText}\n"
            . ($this->budget ? "ميزانية الزبون: {$this->budget} ليرة. اقترح عبوات سعر كل منها لا يتجاوز الميزانية، واذكر أنك التزمت بها.\n" : '')
            . (($needs = $this->needsHint($message)) ? "منتجات تذكر فوائدها المكتوبة حاجة الزبون (ابدأ بها): {$needs}\n" : '')
            . ($page ? "الصفحة التي يتصفحها: {$page}\n" : '')
            . "\nبيانات المتجر:\n" . $context
            . ($en ? "\n\nIMPORTANT: the customer is using English now. Write \"reply\" and every item of \"quick_replies\" in English only." : '');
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

        // سكري، سرطان، حمل، رضيع: جواب بدون بطاقات بيع، مهما اقترح النموذج
        $sensitive = $this->isHealthSensitive($message);
        if ($sensitive) {
            $cards = [];
        }

        if (! $cards && ! $sensitive) {
            foreach ($this->mentionedCards($message, $catalog) as $card) {
                $cards[$card['slug']] = $card;
            }
        }

        if ($this->budget) {
            $cards = array_filter(array_map(fn ($card) => $this->withinBudget($card, $this->budget), $cards));
        }

        $blocks = $this->cardsBlock(array_values($cards), $message);

        $quick = array_values(array_filter(array_map(
            fn ($q) => mb_substr(trim((string) $q), 0, 60, 'UTF-8'),
            array_slice((array) ($data['quick_replies'] ?? []), 0, 3)
        ), fn ($q) => $q !== '' && ! $this->repeatsCard($q, $cards)));
        if ($quick) {
            $blocks[] = $this->actions(array_map(fn ($q) => ['type' => 'ask', 'labelAr' => $q, 'labelEn' => $q, 'text' => $q], $quick));
        }

        $nav = is_string($data['navigate'] ?? null) ? $this->navAction($data['navigate'], $this->currentUser, $this->currentPage) : null;
        if ($nav) {
            $blocks[] = $this->actions([$nav]);
        }

        $reply = $this->withoutGreeting($this->clean((string) $data['reply']));

        return $this->result($reply !== '' ? $reply : ($cards ? '👇' : $this->clean($content)), $blocks);
    }

    /** سؤال السكري: جواب ثابت من عنا (صياغة النموذج كانت تطلع مكسّرة)، بدون منتجات */
    private function diabetesIntent(string $message, bool $en): ?array
    {
        if (! array_intersect($this->words($message), ['سكري', 'السكري', 'للسكري', 'diabetes', 'diabetic', 'diabetics'])
            && ! $this->knowledge->containsAny($message, ['مرضى السكر', 'مريض سكر', 'معي سكر', 'عندي سكر', 'مرض السكر'])) {
            return null;
        }

        return $this->result($en
            ? 'Honey raises blood sugar just like other sugars, so it is best to ask your doctor first 🌼'
            : 'العسل بيرفع سكر الدم متل باقي السكريات، فالأفضل تسأل طبيبك أول 🌼');
    }

    /** سؤال عن مرض أو حالة ما منقترح إلها منتجات (الجواب: اسأل طبيبك) */
    private function isHealthSensitive(string $message): bool
    {
        return (bool) array_intersect($this->words($message), ['سكري', 'السكري', 'للسكري', 'سرطان', 'السرطان', 'للسرطان', 'ورم', 'اورام', 'الاورام', 'حامل', 'للحامل', 'حوامل', 'مرضع', 'للمرضع', 'رضيع', 'الرضيع', 'للرضيع',
                'diabetes', 'diabetic', 'diabetics', 'cancer', 'tumor', 'tumour', 'pregnant', 'pregnancy', 'breastfeeding', 'infant'])
            || $this->knowledge->containsAny($message, ['مرضى السكر', 'مريض سكر', 'معي سكر', 'عندي سكر', 'مرض السكر']);
    }

    /** "أهلاً بك! ..." بأول كل رد بتطوّل بلا فايدة (الترحيب إله رده الخاص) */
    private function withoutGreeting(string $reply): string
    {
        $rest = preg_replace('/^(?:أهلاً|أهلا|اهلا|مرحباً|مرحبا)(?:\s+(?:بك|بكِ|فيك|وسهلاً|وسهلا|يا|زميلي))*\s*[!،,.:]+\s*/u', '', $reply) ?? $reply;

        return mb_strlen($rest, 'UTF-8') >= 20 ? $rest : $reply;
    }

    /** زر مثل "عسل السدر" أو "بدي عسل السدر" وبطاقة السدر أصلاً معروضة فوقه: ما في داعي له */
    private function repeatsCard(string $quick, array $cards): bool
    {
        $words = array_map(fn ($w) => $this->knowledge->stripArticle($w), $this->words($quick));
        $words = array_diff($words, ['بدي', 'اريد', 'ضيف', 'ضيفلي', 'عسل', 'honey', 'i', 'want', 'add', 'the']);
        foreach ($cards as $card) {
            $name = array_map(fn ($w) => $this->knowledge->stripArticle($w), $this->words($card['nameAr'] . ' ' . $card['nameEn']));
            if ($words && ! array_diff($words, $name)) {
                return true;
            }
        }

        return false;
    }

    /**
     * بدون الذكاء الاصطناعي (ما في مفتاح، أو Gemini واقف، أو النت مقطوع): رد قصير ولطيف بلغة الزبون،
     * مع بطاقات وأزرار متل الرد العادي، حتى ما يحس الزبون بفرق.
     */
    private function fallback(array $knowledge, string $message, array $catalog, bool $en = false): array
    {
        $k = $this->knowledge;
        $user = $this->currentUser;
        $page = $this->currentPage;

        // 0) سكري، سرطان، حمل، رضيع: ما منقترح منتجات
        if ($this->isHealthSensitive($message)) {
            return $this->result(
                $en ? "For this, please ask your doctor before having honey or any hive product. Honey raises blood sugar, and it is never for babies under one year." : 'بهالحالة الأفضل تسأل طبيبك قبل العسل أو أي منتج من الخلية. العسل بيرفع سكر الدم، وممنوع تحت عمر السنة.',
                [$this->actions(array_filter([$this->whatsappAction()]))]
            );
        }

        // 1) منتج بالاسم: جواب من معلوماته (فوائد / أطيب طريقة / طريقة الاستعمال) + بطاقته
        if ($cards = $this->mentionedCards($message, $catalog)) {
            return $this->result($this->productFacts($cards, $message, $en), $this->cardsBlock($cards, $message));
        }

        // 2) حاجة (مناعة، سعال، طاقة...) أو ميزانية: منتجات تذكر فوائدها هالحاجة
        $needSlugs = array_filter(explode(', ', (string) $this->needsHint($message)));
        if ($needSlugs || $this->budget) {
            $picks = $needSlugs ? array_values(array_filter(array_map(fn ($s) => $catalog[$s] ?? null, $needSlugs))) : array_values($catalog);
            if ($this->budget) {
                $picks = array_values(array_filter(array_map(fn ($card) => $this->withinBudget($card, $this->budget), $picks)));
                if (! $needSlugs) {
                    // بدون حاجة محددة: الأقرب للميزانية أول (مو أرخص شي بالمتجر)
                    $price = fn ($card) => collect($card['variants'])->firstWhere('id', $card['preselect']['variantId'])['price'];
                    usort($picks, fn ($a, $b) => $price($b) <=> $price($a));
                }
            }
            if ($picks = array_slice($picks, 0, 3)) {
                return $this->result(
                    ($en ? 'These could suit what you need 👇' : 'هدول ممكن يناسبوا طلبك 👇')
                    . ($this->budget ? ($en ? " (within your {$this->budget} budget)" : " (ضمن ميزانيتك {$this->budget})") : ''),
                    [['type' => 'products', 'items' => $picks]]
                );
            }
        }

        // 3) أرخص / أغلى: ملخص الأسعار + بطاقات
        $cheap = $k->containsAny($message, ['ارخص', 'cheap', 'lowest price', 'best price']);
        if ($cheap || $k->containsAny($message, ['اغلى', 'expensive'])) {
            $priced = array_filter($catalog, fn ($p) => $this->minPrice($p) !== null);
            uasort($priced, fn ($a, $b) => $cheap ? $this->minPrice($a) <=> $this->minPrice($b) : $this->minPrice($b) <=> $this->minPrice($a));
            $summary = array_slice((array) ($knowledge['price_summary'] ?? []), 0, 6);

            return $this->result(
                $en
                    ? ($cheap ? '💰 Here are our best-value picks right now 👇' : '👑 Here are our premium picks 👇')
                    : ($summary ? "💰 هاد ملخص الأسعار هلق:\n• " . implode("\n• ", $summary) : ($cheap ? '💰 هدول أوفر خياراتنا هلق 👇' : '👑 هدول أفخم خياراتنا 👇')),
                [['type' => 'products', 'items' => array_slice(array_values($priced), 0, 3)]]
            );
        }

        // 4) الطلب / الدفع / التوصيل / الحساب: من ملف المعرفة
        $steps = array_map(fn ($s) => trim(preg_replace('/^[\d\x{0660}-\x{0669}]+\.\s*/u', '', (string) $s) ?? $s), (array) ($knowledge['how_to_order'] ?? []));
        $topics = [
            'order' => [['كيف بطلب', 'كيف اطلب', 'كيف بدي اطلب', 'طريقه الطلب', 'كيف الطلب', 'how to order', 'how do i order', 'place an order'],
                array_values(array_intersect_key($steps, array_flip([1, 3, 4]))),
                'Pick sizes on the Honey types or Hive products page, add them to your cart, then tap Checkout (log in needed), enter your address and payment method and confirm.'],
            'payment' => [['دفع', 'ادفع', 'شام كاش', 'payment', 'pay'],
                [data_get($knowledge, 'payment.methods')],
                'Payment is cash on delivery or Sham Cash.'],
            'delivery' => [['توصيل', 'شحن', 'بيوصل', 'بتوصلو', 'رسوم', 'delivery', 'deliver', 'shipping'],
                [data_get($knowledge, 'delivery.areas_and_time'), data_get($knowledge, 'delivery.fees')],
                trim('The store reviews each order, then contacts you to confirm delivery to your area and the time. ' . data_get($knowledge, 'delivery.fees_en'))],
            'account' => [['حساب', 'انشاء حساب', 'account', 'register', 'sign up'],
                [data_get($knowledge, 'account.required'), data_get($knowledge, 'account.how_to_register')],
                'You can browse and fill your cart without an account; to place an order you need to log in. Signing up takes your name, email, Syrian mobile number and a password.'],
            'app' => [['تطبيق', 'موبايل', 'mobile app', 'the app'],
                [data_get($knowledge, 'mobile_app.about')],
                'Yes, we have a mobile app with the same account, products and prices. Open the store address with /m at the end on your phone, then add it to your home screen.'],
            'map' => [['خريطه', 'موقعي', 'my location', 'on the map'],
                [data_get($knowledge, 'delivery.map')],
                'You can pick your delivery place on the map, or use the “My location” button, when you enter your address.'],
            'tracking' => [['تتبع', 'المندوب', 'track', 'courier'],
                [data_get($knowledge, 'delivery.tracking'), data_get($knowledge, 'delivery.failed_delivery')],
                'Order stages are in “My orders”. Once the courier sets off you can follow them live on the map.'],
            'hive' => [['خليتي', 'مكافا', 'my hive', 'reward'],
                [data_get($knowledge, 'rewards.my_hive')],
                '“My Hive” is the app reward: every delivered order fills a cell, and 6 cells earn 15% off one order in the app.'],
        ];
        $lines = [];
        foreach ($topics as [$words, $ar, $enLine]) {
            if ($k->containsAny($message, $words)) {
                array_push($lines, ...($en ? [$enLine] : array_filter($ar)));
            }
        }
        if ($lines) {
            return $this->result(
                ($en ? "Here's how it works:\n• " : "هيك بتمشي الأمور:\n• ") . implode("\n• ", array_slice($lines, 0, 7)),
                [$this->actions(array_filter([$this->navAction('honey', $user, $page), $this->whatsappAction()]))]
            );
        }

        // 5) شو عندكم / الأنواع / المنتجات
        if ($k->containsAny($message, ['انواع', 'منتجات', 'شو عندكم', 'ايش عندكم', 'قائمه', 'what do you have', 'types', 'products', 'menu'])) {
            $honey = count(array_filter($catalog, fn ($p) => $p['category'] === CatalogService::HONEY));
            $hive = count($catalog) - $honey;

            return $this->result(
                $en
                    ? "🍯 We have {$honey} honey types and {$hive} beehive products. Pick a section, or tell me what you need it for:"
                    : "🍯 عنا {$honey} نوع عسل و{$hive} منتج من خلية النحل. اختار القسم، أو قلّي لشو بدك ياه:",
                [$this->actions(array_filter([
                    $this->navAction('honey', $user, $page),
                    $this->navAction('hive', $user, $page),
                    $this->ask('🔥 العروض', '🔥 Offers', 'شو العروض الحالية؟', 'What offers do you have?'),
                ]))]
            );
        }

        // 6) غير ذلك: ما فهمت + أزرار
        return $this->result(
            $en ? "I didn't quite get that 🙈 Try asking about a honey by name, or pick one of these:" : 'ما فهمت عليك منيح 🙈 جرّب تسألني عن نوع عسل بالاسم، أو اختار من هون:',
            [$this->actions(array_filter([
                $this->ask('🍯 أنواع العسل', '🍯 Honey types', 'شو أنواع العسل المتوفرة؟', 'What honey types do you have?'),
                $this->ask('🛡️ عسل للمناعة', '🛡️ For immunity', 'بدي عسل يقوّي المناعة', 'I want honey that boosts immunity'),
                $this->ask('💰 أرخص الأسعار', '💰 Best prices', 'شو أرخص عسل عندكم؟', 'What is your cheapest honey?'),
                $this->whatsappAction(),
            ]))]
        );
    }

    /** جواب الرد الاحتياطي عن منتج: فوائده، أو أطيب طريقة، أو طريقة الاستعمال، أو تعريف قصير */
    private function productFacts(array $cards, string $message, bool $en): string
    {
        $k = $this->knowledge;
        $p = $cards[0];
        $name = $en ? $p['nameEn'] : $p['nameAr'];
        $d = $this->details[$p['slug']] ?? [];
        $spec = function (array $labels) use ($d, $en): ?string {
            foreach ($d['specsAr'] ?? [] as $i => $s) {
                if (in_array($s['label'] ?? '', $labels, true)) {
                    return $en ? ($d['specsEn'][$i]['text'] ?? $s['text']) : $s['text'];
                }
            }

            return null;
        };

        if ($k->containsAny($message, ['اطيب طريقه', 'كيف باكل', 'كيف اكل', 'لاكل', 'best way', 'how to eat', 'enjoy'])
            && ($text = $spec(['أطيب طريقة', 'طريقة الاستعمال']))) {
            return ($en ? "🥄 Best way to enjoy {$name}: " : "🥄 أطيب طريقة لـ{$name}: ") . $text;
        }
        if ($k->containsAny($message, ['كيف بستعمل', 'كيف استعمل', 'طريقه الاستعمال', 'طريقه استعمال', 'how to use', 'how do i use', 'usage'])
            && ($text = $spec(['طريقة الاستعمال', 'أطيب طريقة']))) {
            $note = $spec(['تنبيه']);

            return ($en ? "🥄 How to use {$name}: " : "🥄 طريقة استعمال {$name}: ") . $text . ($note ? "\n⚠️ " . $note : '');
        }
        $benefits = $en ? ($d['benefitsEn'] ?? []) : ($d['benefitsAr'] ?? []);
        if ($benefits && $k->containsAny($message, ['فوايد', 'فايده', 'بيفيد', 'منافع', 'benefit', 'good for'])) {
            return ($en ? "✨ {$name} is known for:\n• " : "✨ {$name} معروف بـ:\n• ")
                . implode("\n• ", array_map(fn ($b) => trim((($b['label'] ?? '') !== '' ? $b['label'] . ': ' : '') . ($b['text'] ?? '')), array_slice($benefits, 0, 3)));
        }
        if (count($cards) > 1) {
            return $en ? 'Here they are 👇 Pick a size and add them to your cart.' : 'تفضل 👇 اختار الحجم وضيفهن لسلتك.';
        }
        $intro = $spec(['ما هو', 'الطعم']);

        return ($intro ? "{$name}: {$intro}\n" : '') . ($en ? 'Pick a size and add it to your cart 👇' : 'اختار الحجم وضيفه لسلتك 👇');
    }

    /** أرخص سعر متوفر للمنتج (أو null إذا كل أحجامه نافدة) */
    private function minPrice(array $card): ?float
    {
        $prices = array_column(array_filter($card['variants'], fn ($v) => $v['status'] === 'available'), 'price');

        return $prices ? (float) min($prices) : null;
    }

    private function whatsappAction(): ?array
    {
        $phone = config('services.whatsapp.phone');

        return $phone ? ['type' => 'link', 'url' => 'https://wa.me/' . $phone, 'labelAr' => '💬 اسأل فريقنا واتساب', 'labelEn' => '💬 Ask our team on WhatsApp'] : null;
    }

    // ───────────────────────── بطاقات المنتجات ─────────────────────────

    /** @return array<string, array> slug → بطاقة (أسعار هذا المستخدم: عادي/تجاري/عرض) */
    private function catalogFor(?User $user): array
    {
        if ($this->catalog !== null) {
            return $this->catalog;
        }

        $this->catalog = [];
        $this->details = [];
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
                        'offer'    => $product['offer'] ? [
                            'maxPercent' => $product['offer']['maxPercent'],
                            'allSizes'   => $product['offer']['allSizes'],
                            'sizesAr'    => $product['offer']['sizesAr'],
                            'sizesEn'    => $product['offer']['sizesEn'],
                            'endsAr'     => $product['offer']['endsAr'],
                            'endsEn'     => $product['offer']['endsEn'],
                        ] : null,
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
                    $this->details[$product['slug']] = [
                        'benefitsAr' => $product['benefitsAr'] ?? [],
                        'benefitsEn' => $product['benefitsEn'] ?? [],
                        'specsAr'    => $product['specsAr'] ?? [],
                        'specsEn'    => $product['specsEn'] ?? [],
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
        $found = $this->preferFullNames($message, array_values(array_filter($catalog, fn ($p) => $this->mentionsName($message, $p['nameAr'], $p['nameEn']))));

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

    /**
     * "الجبلي" تطابق "العسل الجبلي" كاملاً و"عسل الجبلي الجردي" جزئياً: نُبقي المذكورة أسماؤها كاملة
     * (إن وُجدت)، حتى لا يدخل منتج لم يقصده الزبون.
     */
    private function preferFullNames(string $text, array $products): array
    {
        $full = array_values(array_filter($products, fn ($p) => $this->nameCoverage($text, $p['nameAr'], $p['nameEn']) >= 1.0));

        return $full ?: $products;
    }

    /** نسبة الكلمات المميزة من اسم المنتج الموجودة في النص (عربي أو إنكليزي، الأعلى) */
    private function nameCoverage(string $text, string $nameAr, ?string $nameEn): float
    {
        $k = $this->knowledge;
        $generic = self::GENERIC_NAME_WORDS;
        $split = fn ($s) => array_map(fn ($w) => $k->stripArticle($w), preg_split('/[\s\p{P}\p{S}]+/u', $k->normalizeArabic($s), -1, PREG_SPLIT_NO_EMPTY) ?: []);
        $words = $split($text);
        $best = 0.0;
        if ($k->containsAny($text, self::NAME_PHRASES[$nameAr] ?? [])) {
            return 1.0;
        }
        // "عسل الكينا (الأوكالبتوس)": اللي بين قوسين اسم تاني لنفس المنتج، فواحد منهم بيكفي
        $names = array_merge(...array_map(fn ($n) => preg_split('/[()]+/u', (string) $n, -1, PREG_SPLIT_NO_EMPTY) ?: [], [$nameAr, $nameEn]));
        foreach ($names as $name) {
            $tokens = array_values(array_unique(array_filter($split($name), fn ($w) => mb_strlen($w, 'UTF-8') >= 3 && ! in_array($w, $generic, true))));
            if ($tokens) {
                $best = max($best, count(array_intersect($tokens, $words)) / count($tokens));
            }
        }

        return $best;
    }

    /** هل يذكر النص اسم المنتج؟ (الكلمات المميزة فقط، بعد توحيد الهمزات وحذف "ال") */
    private function mentionsName(string $text, string $nameAr, ?string $nameEn): bool
    {
        $k = $this->knowledge;
        if ($k->containsAny($text, self::NAME_PHRASES[$nameAr] ?? [])) {
            return true;
        }
        $generic = self::GENERIC_NAME_WORDS;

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
        // "لعلاج السعال" ← "للسعال": ما منوعد بعلاج
        return trim(preg_replace('/(?<!\p{L})لعلاج ال/u', 'لل', str_replace('**', '', $text)) ?? $text);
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
