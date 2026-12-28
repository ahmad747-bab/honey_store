<?php

namespace App\Services\MobileApp;

use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\User;
use App\Services\Admin\AdminCouriers;
use App\Services\Delivery\FailedDelivery;
use App\Services\Notify\PageNotices;
use App\Services\Store\Contracts\OrderService;
use App\Services\Store\ShamCash;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * مندوب التوصيل في التطبيق: طلباته، تغيير المرحلة، ومشاركة موقعه أثناء التوصيل فقط.
 * التعيين من المتجر: store:courier. الموقع في الكاش (آخر نقطة فقط) ويُحذف عند التسليم.
 */
class AppCourier
{
    private const STALE_SECONDS = 120;
    private const NEXT = ['assigned' => ['preparing', 'out_for_delivery'], 'preparing' => ['out_for_delivery'], 'out_for_delivery' => ['arrived', 'delivered'], 'arrived' => ['delivered']];

    public function __construct(private readonly OrderService $orders)
    {
    }

    /** يعيّن المندوب للطلب، ويبدأ تجهيز الطلب إن كان ما زال قيد المراجعة. $by = الأدمن الذي عيّنه */
    public function assign(int $orderId, User $courier, ?int $by = null): bool
    {
        $delivery = Delivery::with('order')->where('order_id', $orderId)->first();
        if (! $delivery || $courier->role !== 'courier' || in_array($delivery->order->order_status, ['delivered', 'cancelled'], true)) {
            return false;
        }
        if ($delivery->order->order_status === 'pending') {
            $this->orders->setStatus($orderId, 'preparing', 'courier');
        }
        if ($delivery->courier_id !== null && $delivery->courier_id !== $courier->id) {
            Cache::forget("courier-tracking:{$delivery->id}"); // موقع المندوب السابق لا يبقى على خريطة الزبون
        }
        if ($delivery->courier_id !== $courier->id) {
            app(PageNotices::class)->courierChanged($orderId, $delivery->courier_id, $courier->id);
        } elseif (FailedDelivery::of($delivery, $delivery->order)) {
            app(PageNotices::class)->courierAgain($orderId, $courier->id);
        }
        $delivery->update(['courier_id' => $courier->id, 'assigned_by' => $by, 'assigned_at' => now(), 'delivery_status' => $delivery->order->order_status === 'out_for_delivery' ? 'on_the_way' : 'assigned']);

        return true;
    }

    public function assignments(User $courier): array
    {
        return ['assignments' => $this->own($courier)
            ->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['delivered', 'cancelled']))
            ->latest('assigned_at')->get()->map(fn (Delivery $d) => $this->item($d))->values()->all(),
            'cashSyp'        => AppId::money(app(AdminCouriers::class)->cashWith($courier->id)),
            'deliveredToday' => $this->deliveredToday($courier)];
    }

    public function deliveredToday(User $courier): int
    {
        return Delivery::where('courier_id', $courier->id)->where('delivered_at', '>=', CarbonImmutable::now(config('store.timezone'))->startOfDay()->utc())
            ->whereHas('order', fn ($q) => $q->where('order_status', 'delivered'))->count();
    }

    /** ما يدفعه الزبون بيده عند الاستلام (0 = دافع من قبل أو شام كاش) */
    public static function due(Order $order): float
    {
        return $order->payment_method === 'cash_on_delivery' && ($order->payment?->status ?? 'pending') === 'pending' ? (float) $order->total_price : 0.0;
    }

    public function order(User $courier, int $orderId): array
    {
        $d = $this->own($courier)->where('order_id', $orderId)->first() ?? throw new AppError('ORDER_NOT_FOUND', 404);

        return [
            ...collect($this->item($d))->except(['id', 'updatedAt'])->all(),
            'assignmentId'         => AppId::encode($d->id),
            'buildingApartment'    => null,
            'addressDetails'       => $d->order->address?->details,
            'deliveryInstructions' => $d->delivery_notes,
            'items'                => $d->order->items->map(fn ($i) => [
                'nameAr'   => AppId::digits(trim("{$i->name_ar} {$i->size_ar}")),
                'nameEn'   => trim(($i->name_en ?: $i->name_ar) . ' ' . $i->size_en),
                'quantity' => (int) $i->quantity,
                'imageRef' => ($image = $i->variant?->image_url ?: $i->variant?->product?->image_url) ? asset($image) : null,
            ])->values()->all(),
        ];
    }

    public function history(User $courier, array $filters): array
    {
        $done = $this->own($courier)->whereHas('order', fn ($q) => $q->whereIn('order_status', ['delivered', 'cancelled']))->latest('id')->limit(300)->get()
            ->map(fn (Delivery $d) => [
                'assignmentId'   => AppId::encode($d->id),
                'orderId'        => AppId::encode($d->order_id),
                'orderReference' => '#' . $d->order_id,
                ...$this->place($d),
                'status'         => $d->order->order_status === 'delivered' ? 'delivered' : 'cancelled',
                'finalizedAt'    => Carbon::parse($d->delivered_at ?? $d->assigned_at ?? $d->order->created_at)->toIso8601ZuluString(),
            ]);
        $search = mb_strtolower(trim((string) ($filters['search'] ?? ''), " #"));
        $status = $filters['status'] ?? 'all';
        $items = $done
            ->when($status !== 'all', fn ($c) => $c->where('status', $status))
            ->when($search !== '', fn ($c) => $c->filter(fn ($i) => str_contains(mb_strtolower($i['orderReference'] . ' ' . $i['recipientName'] . ' ' . $i['area']), $search)))
            ->when($filters['from'] ?? null, fn ($c, $from) => $c->where('finalizedAt', '>=', $from))
            ->when($filters['to'] ?? null, fn ($c, $to) => $c->where('finalizedAt', '<=', mb_substr($to, 0, 10) . 'T23:59:59Z'));
        $from = max(0, (int) ($filters['cursor'] ?? 0));

        return [
            'items'      => $items->slice($from, 20)->map(fn ($i) => collect($i)->except('recipientPhone')->all())->values()->all(),
            'totalCount' => $items->count(),
            'nextCursor' => $items->count() > $from + 20 ? (string) ($from + 20) : null,
            'statistics' => ['total' => $done->count(), 'delivered' => $done->where('status', 'delivered')->count(), 'failedDelivery' => 0, 'cancelled' => $done->where('status', 'cancelled')->count()],
        ];
    }

    /** ما قدر يسلّمه: الطلب يبقى معه، والمتجر يصله الخبر ويقرر، والزبون لا يرى موقعه بعدها */
    public function fail(User $courier, int $assignmentId, string $reason, ?string $note = null): array
    {
        DB::transaction(function () use ($courier, $assignmentId, $reason, $note) {
            Delivery::whereKey($assignmentId)->lockForUpdate()->first();   // كبستين ورا بعض = خبر واحد
            $d = $this->mine($courier, $assignmentId);
            if (! isset(FailedDelivery::REASONS[$reason]) || ! in_array($this->stage($d), ['out_for_delivery', 'arrived'], true) || FailedDelivery::of($d, $d->order)) {
                throw new AppError('INVALID_STATUS_TRANSITION', 409, __('لا يمكن الانتقال إلى هذه المرحلة الآن.'));
            }
            $note = mb_substr(trim((string) $note), 0, 200) ?: null;
            $d->update(['delivery_status' => 'failed', 'failed_at' => now(), 'failed_reason' => $reason, 'failed_note' => $note]);
            OrderStatusEvent::create(['order_id' => $d->order_id, 'status' => 'failed', 'note' => 'courier: ' . implode('، ', array_filter([FailedDelivery::REASONS[$reason][0], $note]))]);
        });
        $d = $this->mine($courier, $assignmentId);
        $this->track($d, ['active' => false, 'startedAt' => null, 'endedAt' => now()->toIso8601ZuluString(), 'arrivedAt' => null, 'location' => null]);
        $this->moved();

        return $this->item($d);
    }

    public function setStatus(User $courier, int $assignmentId, string $status): array
    {
        $d = $this->mine($courier, $assignmentId);
        if ($status === 'out_for_delivery' && FailedDelivery::of($d, $d->order)) {
            $this->again($d);

            return $this->item($d);
        }
        if (! in_array($status, self::NEXT[$this->stage($d)] ?? [], true)) {
            throw new AppError('INVALID_STATUS_TRANSITION', 409, __('لا يمكن الانتقال إلى هذه المرحلة الآن.'));
        }

        if ($status === 'out_for_delivery' && ShamCash::waits($d->order)) {
            throw new AppError('PAYMENT_NOT_CONFIRMED', 409, __('دفعة هالطلب ما تأكدت لسا. احكي مع المتجر قبل ما تاخده.'));
        }

        if ($status === 'arrived') {
            $d->update(['delivery_status' => 'arrived']);
            $this->track($d, ['arrivedAt' => now()->toIso8601ZuluString()]);
            defer(fn () => app(AppPush::class)->courierArrived($d->order_id, $d->order->user));
            app(PageNotices::class)->customer($d->order_id, 'arrived');
        } else {
            $this->orders->setStatus($d->order_id, $status, 'courier');
        }
        if ($status === 'delivered') {
            $this->track($d, ['active' => false, 'endedAt' => now()->toIso8601ZuluString(), 'location' => null]);
        }

        return $this->item($this->mine($courier, $assignmentId));
    }

    public function startTracking(User $courier, int $assignmentId): array
    {
        $d = $this->mine($courier, $assignmentId);
        if (! in_array($this->stage($d), ['out_for_delivery', 'arrived'], true)) {
            throw new AppError('TRACKING_NOT_ALLOWED', 409, __('ابدأ التوصيل أولاً ثم شارك موقعك.'));
        }
        if (FailedDelivery::of($d, $d->order)) {
            $this->again($d);
        }
        // المندوب يتوجه لزبون واحد: البقية لا يرون موقعه وهو رايح لغيرهم
        foreach ($this->own($courier)->whereKeyNot($d->id)->whereHas('order', fn ($q) => $q->where('order_status', 'out_for_delivery'))->get() as $other) {
            if ($this->tracking($other)['active']) {
                $this->track($other, ['active' => false, 'endedAt' => now()->toIso8601ZuluString(), 'location' => null]);
            }
        }
        $this->track($d, ['active' => true, 'startedAt' => now()->toIso8601ZuluString(), 'endedAt' => null]);
        $this->moved();

        return $this->item($d);
    }

    public function endTracking(User $courier, int $assignmentId): array
    {
        $d = $this->mine($courier, $assignmentId);
        $this->track($d, ['active' => false, 'endedAt' => now()->toIso8601ZuluString()]);
        $this->moved();

        return $this->item($d);
    }

    public function saveLocation(User $courier, int $assignmentId, float $latitude, float $longitude, ?float $accuracy): array
    {
        $d = $this->mine($courier, $assignmentId);
        // المتجر سلّم الطلب أو ألغاه والمندوب ما زال يشارك موقعه: يتوقف
        if (! $this->tracking($d)['active'] || ! in_array($this->stage($d), ['out_for_delivery', 'arrived'], true)) {
            throw new AppError('TRACKING_NOT_ACTIVE');
        }
        $this->track($d, ['location' => ['latitude' => $latitude, 'longitude' => $longitude, 'accuracy' => $accuracy, 'recordedAt' => now()->toIso8601ZuluString()]]);

        return $this->location($d);
    }

    /** ما يراه الزبون عن مندوبه، أو null إن لم يُعيَّن أحد */
    public function forOrder(int $orderId): ?array
    {
        $d = Delivery::with(['courier', 'order.address'])->where('order_id', $orderId)->whereNotNull('courier_id')->first();
        if (! $d?->courier) {
            return null;
        }
        $tracking = $this->tracking($d);
        $location = $this->location($d);

        return [
            'stage'     => $this->stage($d),
            'failed'    => $this->failed($d),
            'name'      => $d->courier->full_name,
            'phone'     => $d->courier->phone,
            'active'    => $tracking['active'],
            'startedAt' => $tracking['startedAt'],
            'endedAt'   => $tracking['endedAt'],
            'location'  => $location,
            'minutes'   => $location && $tracking['active'] ? $this->minutes($location, $this->destination($d)) : null,
        ];
    }

    /** @return Collection<int, string> طلبات الزبون التي وصل مندوبها ولم تُسلَّم بعد: رقم الطلب ← وقت الوصول */
    public function arrivals(User $customer): Collection
    {
        return Delivery::where('delivery_status', 'arrived')
            ->whereHas('order', fn ($q) => $q->where('user_id', $customer->id)->where('order_status', 'out_for_delivery'))
            ->get()->mapWithKeys(fn (Delivery $d) => [$d->order_id => $this->tracking($d)['arrivedAt'] ?? now()->toIso8601ZuluString()]);
    }

    /** طلبات المندوب المفتوحة كسجلات، لصفحته برابطه الخاص */
    public function openDeliveries(User $courier): Collection
    {
        return $this->own($courier)->with('order.payment')->whereHas('order', fn ($q) => $q->whereNotIn('order_status', ['delivered', 'cancelled']))->orderBy('id')->get();
    }

    /** يتغيّر مع كل بداية أو نهاية توجّه، فتتحدّث لوحة الإدارة وحدها */
    public function lastMove(): ?string
    {
        return Cache::get('courier-last-move');
    }

    /** رجع يجرّب بعد «ما قدرت سلّم» */
    private function again(Delivery $d): void
    {
        $d->update(['delivery_status' => 'on_the_way']);
        $this->moved();
    }

    private function moved(): void
    {
        Cache::put('courier-last-move', (string) microtime(true), now()->addDays(2));
    }

    private function own(User $courier)
    {
        if ($courier->role !== 'courier') {
            throw new AppError('FORBIDDEN', 403);
        }

        return Delivery::with(['order.address', 'order.user', 'order.payment', 'order.items.variant.product'])->where('courier_id', $courier->id);
    }

    private function mine(User $courier, int $assignmentId): Delivery
    {
        return $this->own($courier)->find($assignmentId) ?? throw new AppError('ASSIGNMENT_NOT_FOUND', 404);
    }

    private function item(Delivery $d): array
    {
        $tracking = $this->tracking($d);

        return [
            'id'                => AppId::encode($d->id),
            'assignedAt'        => Carbon::parse($d->assigned_at ?? $d->order->created_at)->toIso8601ZuluString(),
            'orderId'           => AppId::encode($d->order_id),
            'orderReference'    => '#' . $d->order_id,
            'orderStatus'       => ['delivered' => 'fulfilled', 'cancelled' => 'cancelled'][$d->order->order_status] ?? 'pending_confirmation',
            'status'            => $this->stage($d),
            'failed'            => $this->failed($d),
            'trackingActive'    => $tracking['active'],
            'trackingStartedAt' => $tracking['startedAt'],
            'trackingEndedAt'   => $tracking['endedAt'],
            ...$this->place($d),
            'totalSyp'          => AppId::money((float) $d->order->total_price),
            'dueSyp'            => AppId::money(self::due($d->order)),   // ما يقبضه المندوب كاش عند الباب
            'isPaid'            => $d->order->payment?->status === 'paid',
            'awaitsPayment'     => ShamCash::waits($d->order),   // شام كاش لم يتأكد: لا يطلع به من المتجر قبل ما يأكد الأدمن
            'destination'       => $this->destination($d),
            'latestLocation'    => $this->location($d),
            'updatedAt'         => now()->toIso8601ZuluString(),
        ];
    }

    /** المرحلة تبقى out_for_delivery حتى لا تتعطل نسخة قديمة من التطبيق، وهذا الحقل يقول إن التسليم ما صار */
    private function failed(Delivery $d): ?array
    {
        $failed = FailedDelivery::of($d, $d->order);

        return $failed === null ? null : ['reasonAr' => $failed['ar'], 'reasonEn' => $failed['en'], 'note' => $failed['note'], 'customerAr' => $failed['customer']['ar'], 'customerEn' => $failed['customer']['en'], 'at' => $failed['at']->toIso8601ZuluString()];
    }

    private function place(Delivery $d): array
    {
        $address = $d->order->address;
        $city = config("store.cities.{$address?->city_code}");

        return [
            'recipientName'  => $address?->recipientName($d->order->user) ?? (string) $d->order->user?->full_name,
            'recipientPhone' => $address?->recipientPhone($d->order->user) ?? (string) $d->order->user?->phone,
            'cityAr'         => $city['ar'] ?? (string) $address?->city,
            'cityEn'         => $city['en'] ?? (string) $address?->city,
            'area'           => (string) $address?->area,
            'street'         => (string) $address?->street_address,
        ];
    }

    public function stage(Delivery $d): string
    {
        return match (true) {
            $d->order->order_status === 'out_for_delivery' && $d->delivery_status === 'arrived' => 'arrived',
            in_array($d->order->order_status, ['preparing', 'out_for_delivery', 'delivered', 'cancelled'], true) => $d->order->order_status,
            default => 'assigned',
        };
    }

    /** @return ?array{latitude:float, longitude:float} دبوس الزبون على الخريطة */
    public function destination(Delivery $d): ?array
    {
        $a = $d->order->address;

        return $a?->latitude !== null && $a?->longitude !== null ? ['latitude' => (float) $a->latitude, 'longitude' => (float) $a->longitude] : null;
    }

    /** @return array{active:bool, startedAt:?string, endedAt:?string, location:?array} */
    public function tracking(Delivery $d): array
    {
        return Cache::get("courier-tracking:{$d->id}", []) + ['active' => false, 'startedAt' => null, 'endedAt' => null, 'location' => null];
    }

    private function track(Delivery $d, array $changes): void
    {
        Cache::put("courier-tracking:{$d->id}", $changes + $this->tracking($d), now()->addDays(2));
    }

    private function location(Delivery $d): ?array
    {
        $point = $this->tracking($d)['location'];

        return $point === null ? null : ['deliveryAssignmentId' => AppId::encode($d->id)] + $point
            + ['isStale' => Carbon::parse($point['recordedAt'])->diffInSeconds(now()) > self::STALE_SECONDS];
    }

    /** تقدير تقريبي: المسافة المستقيمة × 1.4 (انعطافات الطرق) بسرعة 28 كم/س داخل المدينة */
    private function minutes(array $from, ?array $to): ?int
    {
        if ($to === null) {
            return null;
        }
        $lat = deg2rad($to['latitude'] - $from['latitude']);
        $lng = deg2rad($to['longitude'] - $from['longitude']);
        $a = sin($lat / 2) ** 2 + cos(deg2rad($from['latitude'])) * cos(deg2rad($to['latitude'])) * sin($lng / 2) ** 2;
        $km = 12742 * asin(min(1, sqrt($a))) * 1.4;

        return $km > 300 ? null : max(1, (int) ceil($km / 28 * 60));
    }
}
