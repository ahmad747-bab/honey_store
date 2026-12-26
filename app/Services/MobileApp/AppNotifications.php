<?php

namespace App\Services\MobileApp;

use App\Models\BusinessProfile;
use App\Models\HoneyJar;
use App\Models\Offer;
use App\Models\OrderStatusEvent;
use App\Models\Payment;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\Store\ShamCash;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * إشعارات التطبيق تُقرأ من أحداث المتجر نفسها (حالات الطلب، الموافقة على الحساب، العروض)،
 * فلا يلزم إرسالها من مكان آخر. نحفظ لكل مستخدم فقط ما قرأه وما حذفه.
 */
class AppNotifications
{
    private const OFFER = 1_000_000_000;
    private const BUSINESS = 2_000_000_000;
    private const REORDER = 3_000_000_000;
    private const ARRIVED = 4_000_000_000;
    private const HIVE = 5_000_000_000;
    private const JAR = 6_000_000_000;
    private const SUPPORT = 7_000_000_000;
    private const PAYMENT = 8_000_000_000;
    private const REORDER_DAYS = 30;

    private const ORDER_TEXTS = [
        'pending'          => ['orders', 'استلمنا طلبك', 'We received your order', 'رح نراجعه ونبلّش تجهيزه بأقرب وقت.', 'We will review it and start preparing it soon.'],
        'confirmed'        => ['orders', 'تأكّد طلبك ✅', 'Your order is confirmed ✅', 'طلبك مؤكَّد وصار بالدور للتجهيز.', 'It is confirmed and next in line to be prepared.'],   // مرحلة قديمة: للطلبات السابقة فقط
        'preparing'        => ['orders', 'عم نجهّز طلبك 🍯', 'We are preparing your order 🍯', 'فريقنا عم يغلّف العبوات هلأ.', 'Our team is packing your jars now.'],
        'out_for_delivery' => ['delivery', 'طلبك بالطريق 🚚', 'Your order is on the way 🚚', 'المندوب طلع باتجاهك، افتح التتبع لتشوفه.', 'The courier is heading to you. Open tracking to follow.'],
        'failed'           => ['delivery', 'ما قدرنا نسلّمك طلبك', 'We could not deliver your order', 'رح نتواصل معك لنحدد وقت تاني.', 'We will contact you to set a new time.'],
        'delivered'        => ['delivery', 'وصل طلبك 🎉', 'Your order has arrived 🎉', 'صحة وعافية! شكراً لاختيارك عسل إسراء الملكي.', 'Enjoy! Thank you for choosing Esraa Royal Honey.'],
        'cancelled'        => ['orders', 'تم إلغاء الطلب', 'Your order was cancelled', 'إذا كان بالغلط، اطلبه من جديد أو تواصل معنا.', 'If this was a mistake, order again or contact us.'],
    ];

    public function __construct(
        private readonly AppAccount $account,
        private readonly AppCourier $courier,
        private readonly AppHive $hive,
        private readonly AppJars $jars,
    ) {
    }

    public function list(User $user, ?string $category, ?string $cursor, int $limit): array
    {
        $all = $this->all($user);
        $shown = $all->when($category, fn ($c) => $c->where('category', $category))->values();
        $from = max(0, (int) $cursor);

        return [
            'notifications' => $shown->slice($from, $limit)->values()->all(),
            'unreadCount'   => $all->whereNull('readAt')->count(),
            'totalCount'    => $shown->count(),
            'nextCursor'    => $shown->count() > $from + $limit ? (string) ($from + $limit) : null,
        ];
    }

    public function markRead(User $user, string $id): void
    {
        $this->mark($user, $id, 'read');
    }

    public function hide(User $user, string $id): void
    {
        $this->mark($user, $id, 'hidden');
    }

    public function readAll(User $user): void
    {
        $state = $this->state($user);
        foreach ($this->all($user)->whereNull('readAt') as $item) {
            $state['read'][$item['id']] = now()->toIso8601ZuluString();
        }
        $this->save($user, $state);
    }

    /** @return Collection<int, array> الأحدث أولاً */
    private function all(User $user): Collection
    {
        $prefs = $this->account->preferences($user)['notificationCategories'];
        $state = $this->state($user);

        return collect([...$this->arrived($user), ...$this->orders($user), ...$this->payments($user), ...$this->offers($user), ...$this->business($user), ...$this->support($user), ...$this->hiveReady($user), ...$this->jarsLow($user), ...$this->reorder($user)])
            ->filter(fn ($n) => ($prefs[$n['category']] ?? true) && ! isset($state['hidden'][$n['id']]))
            ->sortByDesc('createdAt')
            ->take(100)
            ->map(fn ($n) => ['readAt' => $state['read'][$n['id']] ?? null] + $n)
            ->values();
    }

    private function orders(User $user): array
    {
        return OrderStatusEvent::query()
            ->join('orders', 'orders.id', '=', 'order_status_events.order_id')
            ->where('orders.user_id', $user->id)
            ->latest('order_status_events.id')->limit(100)
            ->get(['order_status_events.id', 'order_status_events.order_id', 'order_status_events.status', 'order_status_events.created_at'])
            ->filter(fn ($event) => isset(self::ORDER_TEXTS[$event->status]))
            ->map(function ($event) {
                [$category, $titleAr, $titleEn, $bodyAr, $bodyEn] = self::ORDER_TEXTS[$event->status];

                return $this->item($event->id, $category, 'order_' . $event->status, $titleAr, $titleEn,
                    "الطلب #{$event->order_id}: {$bodyAr}", "Order #{$event->order_id}: {$bodyEn}", $event->created_at, 'order', AppId::encode($event->order_id));
            })->all();
    }

    /** جواب المتجر على تحويل شام كاش */
    private function payments(User $user): array
    {
        return Payment::where('payment_method', ShamCash::METHOD)->whereHas('order', fn ($q) => $q->where('user_id', $user->id)->where('order_status', '<>', 'cancelled'))
            ->where(fn ($q) => $q->where(fn ($q) => $q->where('status', 'paid')->whereNotNull('paid_at'))->orWhere(fn ($q) => $q->where('status', 'pending')->whereNotNull('not_found_at')))
            ->latest('id')->limit(20)->get()
            ->map(function (Payment $p) {
                $paid = $p->status === 'paid';
                $at = $paid ? $p->paid_at : $p->not_found_at;
                $id = self::PAYMENT + $at->timestamp % 1000 * 1_000_000 + $p->id;   // كل جواب جديد إشعار جديد

                return $paid
                    ? $this->item($id, 'orders', 'payment_confirmed', 'وصلتنا دفعتك ✅', 'We received your payment ✅', "الطلب #{$p->order_id} مدفوع، ومنبلّش تجهيزه قريباً.", "Order #{$p->order_id} is paid. We will start preparing it soon.", $at, 'order', AppId::encode($p->order_id))
                    : $this->item($id, 'orders', 'payment_not_found', 'ما لقينا تحويلك لسا', 'We could not find your transfer yet', "الطلب #{$p->order_id}: تأكد من رقم العملية وابعته من جديد.", "Order #{$p->order_id}: check the transaction number and send it again.", $at, 'order', AppId::encode($p->order_id));
            })->all();
    }

    /** "وصل المندوب" حالة عند التوصيل، وليست من مراحل الطلب المسجّلة */
    private function arrived(User $user): array
    {
        return $this->courier->arrivals($user)->map(fn (string $at, int $orderId) => $this->item(self::ARRIVED + $orderId, 'delivery', 'courier_arrived', 'المندوب وصل لعندك 📍', 'Your courier is here 📍',
            "الطلب #{$orderId}: المندوب عند العنوان.", "Order #{$orderId}: the courier is at your address.", $at, 'order', AppId::encode($orderId)))->values()->all();
    }

    /** العروض الحالية العلنية فقط: العرض السرّي يبقى سراً */
    private function offers(User $user): array
    {
        return Offer::running()->with('product')->where('is_secret', false)
            ->latest('id')->limit(10)->get()
            ->filter(fn (Offer $offer) => $offer->product !== null)
            ->map(function (Offer $offer) use ($user) {
                $value = (float) $offer->discount_value;
                $off = $offer->discount_type === 'percent' ? $value + 0 . '%' : number_format($value);
                $at = max(Carbon::parse($offer->starts_at ?? $offer->created_at), $user->created_at);

                return $this->item(self::OFFER + $offer->id, 'offers', 'offer', "🔥 خصم {$off} على {$offer->product->name_ar}", "🔥 {$off} off " . ($offer->product->name_en ?: $offer->product->name_ar),
                    $offer->title_ar ?: 'عرض لفترة محدودة.', $offer->title_en ?: 'A limited-time offer.', $at, null, null);
            })->all();
    }

    /** رد المتجر على رسالة من "تواصل معنا". كل رد جديد إشعار جديد غير مقروء */
    private function support(User $user): array
    {
        return SupportMessage::where('user_id', $user->id)->whereNotNull('reply')->latest('replied_at')->limit(10)->get()
            ->map(fn (SupportMessage $m) => $this->item(self::SUPPORT + $m->replied_at->timestamp % 1000 * 1_000_000 + $m->id, 'account', 'support_reply', "رد المتجر على «{$m->subject}» 💬", "The store replied to “{$m->subject}” 💬",
                $m->reply, $m->reply, $m->replied_at, 'account', AppId::encode($user->id)))->all();
    }

    private function business(User $user): array
    {
        $profile = BusinessProfile::where('user_id', $user->id)->first();
        $percent = $profile?->discountPercent() ?? 0;
        [$type, $titleAr, $titleEn, $bodyAr, $bodyEn, $at] = match (true) {
            $profile === null                          => null,
            $profile->isApproved() && data_get(last($profile->reviews ?? []), 'decision') === 'discount' => ['business_approved', 'تغيّر خصم حسابك التجاري 💼', 'Your business discount has changed 💼',
                $percent > 0 ? "صار خصمك {$percent}% على كل المنتجات. طلباتك القديمة بقيت بأسعارها." : 'صارت أسعارك متل السعر العادي. طلباتك القديمة بقيت بأسعارها.',
                $percent > 0 ? "You now get {$percent}% off every product. Your earlier orders keep their prices." : 'You now pay the regular prices. Your earlier orders keep their prices.',
                Carbon::parse(last($profile->reviews)['at'])],
            $profile->isApproved()                     => ['business_approved', 'تم اعتماد حسابك التجاري 🎉', 'Your business account is approved 🎉',
                $percent > 0 ? 'صارت أسعارك الخاصة ظاهرة على كل المنتجات.' : 'صار حسابك مفعّل كنشاط تجاري.',
                $percent > 0 ? 'Your trade prices now show on every product.' : 'Your business account is now active.', $profile->approved_at],
            $profile->needsReply()                     => ['business_info', 'محتاجين معلومة منك لحسابك التجاري', 'We need more details for your business account',
                (string) $profile->review_note, (string) $profile->review_note, $profile->info_requested_at],
            $profile->approval_status === 'rejected'   => ['business_rejected', 'ما تم اعتماد حسابك التجاري', 'Your business account was not approved',
                $profile->review_note ?: 'تواصل معنا لنعرف التفاصيل.', $profile->review_note ?: 'Contact us for the details.', $profile->approved_at],
            default                                    => null,
        } ?? array_fill(0, 6, null);
        if ($type === null) {
            return [];
        }

        // كل قرار جديد = إشعار جديد غير مقروء
        return [$this->item(self::BUSINESS + count($profile->reviews ?? []) * 1_000_000 + $profile->id, 'account', $type, $titleAr, $titleEn, $bodyAr, $bodyEn,
            $at ?? $profile->created_at ?? $user->created_at, 'account', AppId::encode($user->id))];
    }

    private function hiveReady(User $user): array
    {
        $reward = $this->hive->ready($user);

        return $reward === null ? [] : [$this->item(self::HIVE + $reward->id, 'offers', 'hive_ready', 'اكتملت خليتك 👑', 'Your honeycomb is full 👑',
            "كسبت خصم {$reward->percent}% على طلبك الجاي من التطبيق.", "You earned {$reward->percent}% off your next order in the app.", $reward->created_at, null, null)];
    }

    /** "خزانتي": مرطبان بقي منه القليل */
    private function jarsLow(User $user): array
    {
        return $this->jars->of($user)->filter(fn (HoneyJar $jar) => $jar->isLow() && $jar->variant?->product)->map(function (HoneyJar $jar) {
            $product = $jar->variant->product;
            $days = $jar->daysLeft();
            $arabicDays = match (true) { $days === 1 => 'يوم واحد', $days === 2 => 'يومين', $days <= 10 => "{$days} أيام", default => "{$days} يوم" };

            return $this->item(self::JAR + $jar->id, 'offers', 'jar_low', "{$product->name_ar} قرّب يخلص 🍯", 'Running low: ' . ($product->name_en ?: $product->name_ar) . ' 🍯',
                $days > 0 ? "الباقي بمرطبانك بيكفّي {$arabicDays} تقريباً. بدك نجهّز لك غيره؟" : 'حسب تقديرنا خلص المرطبان. بدك نجهّز لك غيره؟',
                $days > 0 ? "About {$days} " . ($days === 1 ? 'day' : 'days') . ' left. Shall we prepare another one?' : 'By our estimate it is finished. Shall we prepare another one?', $jar->lowSince(), null, null);
        })->values()->all();
    }

    /** بعد شهر من آخر طلب وصل: تذكير لطيف بإعادة الطلب (من عنده خزانة تكفيه تنبيهاتها) */
    private function reorder(User $user): array
    {
        $last = OrderStatusEvent::query()->join('orders', 'orders.id', '=', 'order_status_events.order_id')
            ->where('orders.user_id', $user->id)->where('order_status_events.status', 'delivered')
            ->latest('order_status_events.id')->first(['order_status_events.order_id', 'order_status_events.created_at']);
        $due = $last?->created_at->copy()->addDays(self::REORDER_DAYS);
        $orderedSince = $last && $user->orders()->where('id', '>', $last->order_id)->exists();
        if (! $last || $orderedSince || $due->isFuture() || $this->jars->of($user)->isNotEmpty()) {
            return [];
        }

        return [$this->item(self::REORDER + $last->order_id, 'offers', 'reorder_reminder', 'خلص العسل؟ 🍯', 'Running out of honey? 🍯',
            "مرّ شهر على طلبك #{$last->order_id}. فيك ترجّعه للسلة بكبسة.", "It has been a month since order #{$last->order_id}. Add it back in one tap.", $due, 'order', AppId::encode($last->order_id))];
    }

    private function item(int $id, string $category, string $type, string $titleAr, string $titleEn, string $bodyAr, string $bodyEn, mixed $at, ?string $entity, ?string $entityId): array
    {
        return [
            'id' => AppId::encode($id), 'category' => $category, 'type' => $type,
            'titleAr' => $titleAr, 'titleEn' => $titleEn, 'bodyAr' => $bodyAr, 'bodyEn' => $bodyEn,
            'relatedEntityType' => $entity, 'relatedEntityId' => $entityId,
            'createdAt' => Carbon::parse($at)->toIso8601ZuluString(),
        ];
    }

    private function mark(User $user, string $id, string $as): void
    {
        if (! $this->all($user)->contains('id', $id)) {
            throw new AppError('NOTIFICATION_NOT_FOUND', 404);
        }
        $state = $this->state($user);
        $state[$as][$id] = now()->toIso8601ZuluString();
        $this->save($user, $state);
    }

    private function state(User $user): array
    {
        return Cache::get("mobile-app-notifications:{$user->id}", []) + ['read' => [], 'hidden' => []];
    }

    private function save(User $user, array $state): void
    {
        Cache::forever("mobile-app-notifications:{$user->id}", $state);
    }
}
