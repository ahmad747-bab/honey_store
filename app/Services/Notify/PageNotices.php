<?php

namespace App\Services\Notify;

use App\Models\AppDevice;
use App\Models\Delivery;
use App\Models\OrderStatusEvent;
use App\Models\PageDevice;
use App\Models\Supplier;
use App\Models\SupplyOrder;
use App\Models\SupplyOrderItem;
use App\Models\User;
use App\Services\Admin\AdminNews;
use App\Services\Delivery\CourierPortal;
use App\Services\Delivery\FailedDelivery;
use App\Services\Delivery\OrderTracking;
use App\Services\MobileApp\AppPush;
use App\Services\Store\ShamCash;
use App\Support\Arabic;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * تنبيهات الموقع على الجوال وهو مقفول: المورد والمندوب من رابطهم، والزبون من حسابه أو من رابط التتبّع، والأدمن من جرس اللوحة.
 * كل واحد يفعّلها بكبسة مرة واحدة، وبعدها يصله الخبر وحده بلا واتساب. الإرسال بعد حفظ التغيير وبعد الرد على الصفحة.
 */
class PageNotices
{
    public const SUPPLIER = 'supplier';
    public const COURIER = 'courier';
    public const CUSTOMER = 'customer';
    public const ADMIN = 'admin';
    public const ORDER = 'order';      // من فتح رابط التتبّع: أخبار هذا الطلب فقط، لأن الرابط ممكن ينتقل لغير الزبون

    /** @var array<int, array<int, string>> المندوب ← الطلب ← ماذا حصل. تُجمع حتى يصله إشعار واحد عن طلبات أخذها سوا */
    private array $couriers = [];

    public function __construct(private readonly BrowserPush $browsers, private readonly AppPush $app)
    {
    }

    // ===== تفعيل وإيقاف =====

    /** صاحب الصفحة، أو null إذا الرابط غلط أو توقف */
    public function ownerId(string $owner, ?string $token, ?User $user): ?int
    {
        return match ($owner) {
            self::SUPPLIER => Supplier::where('is_active', true)->where('token', $token)->value('id'),
            self::COURIER  => User::where('role', 'courier')->where('is_active', true)->where('courier_token', $token)->value('id'),
            self::ORDER    => Delivery::where('track_token', $token)->value('order_id'),
            default        => $user?->id,
        };
    }

    /** @param bool $hello أول مرة: يرن الجوال مباشرة ليتأكد صاحبه أنها شغّالة */
    public function turnOn(string $owner, int $id, string $address, array $keys, string $locale, bool $hello): void
    {
        $device = PageDevice::updateOrCreate(
            ['owner' => $owner, 'owner_id' => $id, 'address_hash' => hash('sha256', $address)],
            ['address' => $address, 'keys' => $keys, 'locale' => $locale],
        );
        $device->touch();
        if ($hello) {
            defer(fn () => $this->browsers->send(collect([$device]), fn () => $this->message($device, $this->hello($owner, $id))));
        }
    }

    public function turnOff(string $owner, int $id, string $address): void
    {
        PageDevice::where('owner', $owner)->where('owner_id', $id)->where('address_hash', hash('sha256', $address))->delete();
    }

    /** هل يصله التنبيه وحده؟ (تقرؤها اللوحة لتعرف إن كان واتساب لازماً) */
    public function reaches(string $owner, int $id): bool
    {
        return BrowserPush::key() !== null && PageDevice::where('owner', $owner)->where('owner_id', $id)->exists();
    }

    /** الزبون يصله الخبر من الموقع أو من التطبيق أو من رابط التتبّع */
    public function reachesCustomer(int $userId, int $orderId): bool
    {
        return $this->reaches(self::CUSTOMER, $userId) || $this->reaches(self::ORDER, $orderId) || AppDevice::where('user_id', $userId)->exists();
    }

    // ===== المورد =====

    /** $what: placed طلب جديد، accepted وافق المتجر على سعره، cancelled، received استلم البضاعة */
    public function supply(int $id, string $what): void
    {
        DB::afterCommit(fn () => defer(function () use ($id, $what) {
            $order = SupplyOrder::with('supplier', 'items.variant.product')->find($id);
            $devices = $order ? $this->devices(self::SUPPLIER, $order->supplier_id) : collect();
            if ($devices->isEmpty()) {
                return;
            }
            $this->send($devices, [
                'tag' => "supply-{$id}", 'url' => route('supplier.page', $order->supplier->token, false) . "#order-{$id}",
                'ar'  => match ($what) {
                    'placed'    => ['طلبية جديدة من عسل إسراء 🍯', $this->jars($order) . '. اكبس لتجاوب عليها.'],
                    'accepted'  => ['المتجر وافق على سعرك 👍', "الطلبية رقم {$id}: جهّزها وابعتها للمتجر."],
                    'received'  => ["المتجر استلم الطلبية رقم {$id}", 'وصلت البضاعة، يعطيك العافية.'],
                    'cancelled' => ["انلغت الطلبية رقم {$id}", 'ما في داعي تجهّزها.'],
                },
            ]);
        }));
    }

    private function jars(SupplyOrder $order): string
    {
        $items = $order->items;
        $first = $items->first();
        $jars = Arabic::jars((int) $items->sum('quantity'));

        return $items->count() === 1 ? "{$jars} {$first->variant->product->name_ar}، {$first->variant->weight_label}"
            : "{$jars} من " . Arabic::count($items->unique(fn (SupplyOrderItem $i) => $i->variant->product_id)->count(), 'صنف', 'صنفين', 'أصناف');
    }

    // ===== المندوب =====

    /** الطلب صار مع مندوب، أو انتقل من واحد لواحد */
    public function courierChanged(int $orderId, ?int $from, int $to): void
    {
        DB::afterCommit(function () use ($orderId, $from, $to) {
            if ($from !== null) {
                $this->tellCourier($from, $orderId, 'moved');
            }
            $this->tellCourier($to, $orderId, 'given');
        });
    }

    /** ما قدر يسلّمه، والمتجر بدّه ياه يجرّب مرة تانية */
    public function courierAgain(int $orderId, int $courierId): void
    {
        DB::afterCommit(fn () => $this->tellCourier($courierId, $orderId, 'again'));
    }

    private function tellCourier(int $courierId, int $orderId, string $what): void
    {
        // أخذه وطلع فيه بنفس الكبسة: خبر واحد يكفي
        if ($what !== 'ready' || ! isset($this->couriers[$courierId][$orderId])) {
            $this->couriers[$courierId][$orderId] = $what;
        }
        defer(fn () => $this->sendToCouriers(), 'courier-notices');
    }

    private function sendToCouriers(): void
    {
        [$couriers, $this->couriers] = [$this->couriers, []];
        foreach ($couriers as $courierId => $orders) {
            $courier = User::find($courierId);
            $page = $this->devices(self::COURIER, $courierId);
            $app = AppDevice::where('user_id', $courierId)->get();
            if (! $courier?->is_active || ($page->isEmpty() && $app->isEmpty())) {
                continue;
            }
            $rows = Delivery::with('order.user', 'order.address', 'order.payment')->whereIn('order_id', array_keys($orders))->orderBy('order_id')->get();
            foreach ($rows->groupBy(fn (Delivery $d) => $orders[$d->order_id]) as $what => $deliveries) {
                foreach (in_array($what, ['given', 'ready'], true) ? [$deliveries] : $deliveries->chunk(1) as $group) {
                    $first = $group->first()->order_id;
                    $notice = ['tag' => 'courier-' . $first, 'url' => route('courier.page', $courier->courier_token, false) . "#order-{$first}", 'ar' => $this->courierWords($what, $group)];
                    $this->send($page, $notice);
                    $this->app->send($app, ['id' => $notice['tag'], 'type' => 'courier_order', 'relatedEntityType' => null, 'relatedEntityId' => (string) $first,
                        'titleAr' => $notice['ar'][0], 'titleEn' => $notice['ar'][0], 'bodyAr' => $notice['ar'][1], 'bodyEn' => $notice['ar'][1]]);
                }
            }
        }
    }

    /** @param Collection<int, Delivery> $group @return array{0:string, 1:string} */
    private function courierWords(string $what, Collection $group): array
    {
        $d = $group->first();
        $id = $d->order_id;
        if ($group->count() > 1) {
            $areas = $group->map(fn (Delivery $d) => $d->order->address?->area ?: $d->order->address?->city)->filter()->unique()->implode('، ');
            $n = $group->count();

            $orders = Arabic::count($n, 'طلب', 'طلبين', 'طلبات');
            [$new, $ready] = match (true) { $n === 2 => ['جداد', 'جاهزين'], $n <= 10 => ['جديدة', 'جاهزة'], default => ['جديد', 'جاهز'] };

            return [$what === 'given' ? "معك {$orders} {$new} 🛵" : "{$orders} {$ready} للتوصيل 🛵", $areas ?: 'اكبس لتشوف العناوين.'];
        }
        $due = CourierPortal::due($d->order);
        $who = implode('، ', array_filter([$d->order->user?->full_name, $d->order->address?->area ?: $d->order->address?->city]));

        return match ($what) {
            'given'     => ["معك طلب جديد رقم {$id} 🛵", "{$who}. " . ($due > 0 ? 'بتستلم ' . number_format($due) . ' ليرة كاش.' : 'ما بتاخد كاش.')],
            'ready'     => ["الطلب رقم {$id} جاهز للتوصيل 🛵", "{$who}. استلمه وبلّش التوصيل."],
            'again'     => ["ارجع جرّب الطلب رقم {$id} 🛵", "{$who}. المتجر بدّه ياك توصّله مرة تانية."],
            'moved'     => ["الطلب رقم {$id} انتقل لمندوب تاني", "{$who}. ما عاد عليك توصّله."],
            'cancelled' => ["انلغى الطلب رقم {$id}", "{$who}. لا توصّله."],
        };
    }

    // ===== الزبون =====

    /** تغيّرت حالة طلب: خبر للزبون، وللمندوب إذا كان الطلب معه والتغيير من المتجر */
    public function orderChanged(OrderStatusEvent $event): void
    {
        DB::afterCommit(function () use ($event) {
            $what = match ($event->status) { 'out_for_delivery' => 'ready', 'cancelled' => 'cancelled', default => null };
            if ($what && $event->note !== 'courier' && $courierId = Delivery::where('order_id', $event->order_id)->value('courier_id')) {
                $this->tellCourier($courierId, $event->order_id, $what);
            }
            $news = match (true) {
                $event->status === 'pending' => 'order',
                $event->status === 'failed'  => 'failed',
                $event->status === 'cancelled' && $event->note === 'customer' => 'refund',   // يصل فقط إذا بقيت للزبون مصاري عندنا
                $event->note !== 'courier'   => null,   // الأدمن غيّرها بنفسه
                default                      => ['out_for_delivery' => 'started', 'delivered' => 'delivered'][$event->status] ?? null,
            };
            if ($news) {
                $this->admins("{$news}-{$event->order_id}");
            }
            // الزبون نفسه أنشأ الطلب أو ألغاه الآن: لا داعي لإشعار
            if ($event->status !== 'pending' && $event->note !== 'customer') {
                $this->customer($event->order_id, match (true) {
                    $event->status === 'out_for_delivery' && $event->note === 'courier' => 'coming',
                    ShamCash::expired(collect([$event]))                                => 'expired',
                    default                                                             => $event->status,
                });
            }
        });
    }

    /**
     * $stage: حالات الطلب، و coming المندوب متوجه إليه الآن، و arrived وصل للعنوان، و failed ما قدر يسلّمه، و expired ألغي وحده لأنه لم يُدفع،
     * وأخبار المصاري من ShamCash::tellCustomer: paid وصلت دفعته، و unpaid ما لقينا تحويله، و refunded رجعت مصاري طلبه الملغى، و nothing ما وصل شي لطلبه الملغى.
     */
    public function customer(int $orderId, string $stage): void
    {
        defer(function () use ($orderId, $stage) {
            $d = Delivery::with('order.payment', 'courier')->where('order_id', $orderId)->first();
            if (! $d) {
                return;
            }
            $devices = $this->devices(self::CUSTOMER, $d->order->user_id)->concat($this->devices(self::ORDER, $orderId))->unique('address_hash');
            if ($devices->isNotEmpty()) {
                $this->send($devices, ['tag' => "order-{$orderId}", 'url' => $stage === 'unpaid' ? route('account.orders.pay', $orderId, false) : route('track.page', $d->track_token, false)] + $this->customerWords($stage, $d));
            }
            if (in_array($stage, ['delivered', 'cancelled', 'expired'], true)) {
                PageDevice::where('owner', self::ORDER)->where('owner_id', $orderId)->delete();   // خلص الطلب
            }
        });
    }

    /** @return array{ar: array{0:string, 1:string}, en: array{0:string, 1:string}} */
    private function customerWords(string $stage, Delivery $d): array
    {
        $id = $d->order_id;
        $name = $d->courier?->first_name;
        [$ar, $en] = [$name ? "المندوب {$name}" : 'المندوب', $name ?: 'The courier'];
        $door = OrderTracking::atDoor($d->order);
        $amount = number_format((float) $d->order->payment?->amount);

        return match ($stage) {
            'preparing'        => ['ar' => ['بدأنا تجهيز طلبك 🍯', "الطلب رقم {$id} سيخرج مع المندوب قريباً."], 'en' => ['We started preparing your order 🍯', "Order {$id} will leave with the courier soon."]],
            'out_for_delivery' => ['ar' => ["طلبك خرج مع {$ar} 🚚", 'عندما يتوجه إليك ستراه على الخريطة. اضغط للمتابعة.'], 'en' => ["{$en} has your order 🚚", 'You will see the courier on the map when it is your turn.']],
            'coming'           => ['ar' => ["{$ar} في الطريق إليك 🚚", 'اضغط لتراه على الخريطة لحظة بلحظة.'], 'en' => ["{$en} is on the way to you 🚚", 'Tap to follow the courier live on the map.']],
            'arrived'          => ['ar' => ["{$ar} وصل إليك 🏡", $door['ar']], 'en' => ["{$en} has arrived 🏡", $door['en']]],
            'paid'             => ['ar' => ['وصلتنا دفعتك ✅', "طلبك رقم {$id} مدفوع، وسنبدأ تجهيزه قريباً."], 'en' => ['We received your payment ✅', "Order {$id} is paid. We will start preparing it soon."]],
            'unpaid'           => ['ar' => ['لم نجد تحويلك بعد', "الطلب رقم {$id}: تأكد من رقم العملية وأرسله من جديد."], 'en' => ['We could not find your transfer yet', "Order {$id}: check the transaction number and send it again."]],
            'failed'           => ['ar' => ['لم نتمكن من تسليم طلبك', FailedDelivery::REASONS[$d->failed_reason][2]], 'en' => ['We could not deliver your order', FailedDelivery::REASONS[$d->failed_reason][3]]],
            'delivered'        => ['ar' => ['وصل طلبك 🎉', 'صحتين وعافية! شكراً لاختيارك عسل إسراء الملكي.'], 'en' => ['Your order was delivered 🎉', 'Enjoy! Thank you for choosing Esraa Royal Honey.']],
            'cancelled'        => ['ar' => ["أُلغي طلبك رقم {$id}", 'إن كان بالغلط، تواصل معنا على واتساب.'], 'en' => ["Your order {$id} was cancelled", 'If this was a mistake, contact us on WhatsApp.']],
            'expired'          => ['ar' => ["أُلغي طلبك رقم {$id}", ShamCash::expiredWords()['ar']], 'en' => ["Your order {$id} was cancelled", ShamCash::expiredWords()['en']]],
            'refunded'         => ['ar' => ['أعدنا إليك المبلغ 💸', "{$amount} ليرة عن الطلب رقم {$id}، على حسابك في شام كاش."], 'en' => ['We returned your money 💸', "{$amount} SYP for order {$id}, to your Sham Cash account."]],
            'nothing'          => ['ar' => ["لم نجد تحويلاً للطلب رقم {$id}", 'إن كنت حوّلت المبلغ، راسلنا على واتساب.'], 'en' => ["We found no transfer for order {$id}", 'If you sent the money, message us on WhatsApp.']],
        };
    }

    // ===== الأدمن =====

    /** كل ما يرن باللوحة يصل إشعاراً وهي مسكّرة، بنفس الكلام. $about مفتاحه بقائمة الجرس، مثل order-98 */
    public function admins(string $about): void
    {
        DB::afterCommit(fn () => defer(function () use ($about) {
            foreach (PageDevice::where('owner', self::ADMIN)->get()->groupBy('owner_id') as $id => $devices) {
                $admin = User::where('role', 'admin')->where('is_active', true)->find($id);
                $news = collect($admin ? app(AdminNews::class)->list($admin) : [])->first(fn ($n) => $n['rings'] && ($n['key'] === $about || str_starts_with($n['key'], "{$about}-")));
                if ($news) {
                    $url = parse_url($news['url']);
                    $this->send($devices, ['tag' => $news['key'], 'url' => "{$url['path']}?{$url['query']}", 'home' => route('admin.home', [], false), 'ar' => [$news['title'], $news['text']]]);
                }
            }
        }));
    }

    // ===== الإرسال =====

    private function hello(string $owner, int $id): array
    {
        $words = match ($owner) {
            self::SUPPLIER => ['ar' => ['التنبيهات شغّالة 🐝', 'أول ما المتجر يطلب منك شي بيرن جوالك هيك.']],
            self::COURIER  => ['ar' => ['التنبيهات شغّالة 🐝', 'أول ما يصير معك طلب بيرن جوالك هيك.']],
            self::ADMIN    => ['ar' => ['التنبيهات شغّالة 🐝', 'كل طلب جديد وجواب مورد بيوصلك هون، ولو اللوحة مسكّرة.']],
            default        => ['ar' => ['الإشعارات مفعّلة 🐝', 'سنخبرك بكل خطوة حتى يصل طلبك.'], 'en' => ['Notifications are on 🐝', 'We will tell you about every step until your order arrives.']],
        };

        return $words + ['tag' => 'hello', 'url' => match ($owner) {
            self::SUPPLIER => route('supplier.page', Supplier::whereKey($id)->value('token'), false),
            self::COURIER  => route('courier.page', User::whereKey($id)->value('courier_token'), false),
            self::ORDER    => route('track.page', Delivery::where('order_id', $id)->value('track_token'), false),
            self::ADMIN    => route('admin.home', [], false),
            default        => route('account.orders', [], false),
        }];
    }

    /** @return Collection<int, PageDevice> */
    private function devices(string $owner, int $id): Collection
    {
        return PageDevice::where('owner', $owner)->where('owner_id', $id)->get();
    }

    /** @param Collection<int, PageDevice> $devices */
    private function send(Collection $devices, array $notice): void
    {
        $this->browsers->send($devices, fn (PageDevice $d) => $this->message($d, $notice));
    }

    private function message(PageDevice $device, array $notice): array
    {
        $lang = isset($notice[$device->locale]) ? $device->locale : 'ar';

        return ['title' => $notice[$lang][0], 'body' => $notice[$lang][1], 'tag' => $notice['tag'], 'url' => $notice['url'], 'lang' => $lang, 'dir' => $lang === 'ar' ? 'rtl' : 'ltr'] + array_intersect_key($notice, ['home' => 1]);
    }
}
