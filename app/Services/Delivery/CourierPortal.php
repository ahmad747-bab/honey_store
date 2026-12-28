<?php

namespace App\Services\Delivery;

use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;
use App\Services\Admin\AdminCouriers;
use App\Services\MobileApp\AppCourier;
use App\Services\MobileApp\AppError;
use App\Services\MobileApp\AppPush;
use App\Services\Notify\PageNotices;
use App\Services\Store\ShamCash;
use App\Support\Arabic;
use App\Support\PublicLink;

/**
 * صفحة المندوب من رابطه الخاص، بلا حساب: طلباته، ومشاركة موقعه مع الزبون الذي يتوجه إليه الآن.
 * الخطوات نفسها التي يعملها تطبيق المندوب (AppCourier)، فأي واحد منهما يكمّل عن الثاني.
 */
class CourierPortal
{
    public function __construct(private readonly AppCourier $app, private readonly AdminCouriers $couriers, private readonly AppPush $push, private readonly PageNotices $notices)
    {
    }

    /** مندوب موقوف = رابطه لا يفتح */
    public function courier(string $token): ?User
    {
        return User::where('role', 'courier')->where('is_active', true)->where('courier_token', $token)->first();
    }

    /** كل ما تعرضه الصفحة. stamp يتغيّر عندما يتغيّر شيء يستحق إعادة الرسم (الموقع لا يغيّره) */
    public function page(User $courier): array
    {
        $rank = ['arrived' => 1, 'out_for_delivery' => 2, 'failed' => 3, 'preparing' => 4, 'assigned' => 5];
        $orders = $this->app->openDeliveries($courier)->map(fn (Delivery $d) => $this->row($d))
            ->sortBy(fn ($o) => [$o['live'] ? 0 : $rank[$o['failed'] ? 'failed' : $o['stage']], $o['id']])->values();
        $live = $orders->firstWhere('live', true);
        $page = [
            'name'   => $courier->first_name,
            'orders' => $orders->all(),
            'ready'  => $orders->whereIn('stage', ['out_for_delivery', 'arrived'])->count(),
            'today'  => $this->app->deliveredToday($courier),
            'cash'   => $this->couriers->cashWith($courier->id),
            'live'   => $live ? ['id' => $live['id'], 'name' => $live['first'], 'to' => $live['to']] : null,
        ];

        return $page + ['stamp' => md5(json_encode($page))];
    }

    /** يتوجه لهذا الزبون. $share = سمح بالموقع، فالزبون يراه على الخريطة */
    public function start(User $courier, int $id, bool $share): void
    {
        $delivery = $this->app->openDeliveries($courier)->firstWhere('id', $id) ?? throw new AppError('ASSIGNMENT_NOT_FOUND', 404);
        $before = $this->app->tracking($delivery);
        $wasOut = $this->app->stage($delivery) === 'out_for_delivery';
        if (in_array($this->app->stage($delivery), ['assigned', 'preparing'], true) || FailedDelivery::of($delivery, $delivery->order)) {
            $this->app->setStatus($courier, $id, 'out_for_delivery');
        }
        if ($share) {
            $this->app->startTracking($courier, $id);
        } elseif ($before['active']) {
            $this->app->endTracking($courier, $id);   // كان يشارك وسكّر الموقع من جواله
        }
        // الطلب طلع قبلاً مع غيره من الطلبات، وهلأ إجا دور هالزبون: خبر إضافي مرة واحدة
        if ($share && $wasOut && $before['startedAt'] === null) {
            defer(fn () => $this->push->courierHeading($delivery->order_id, $delivery->order->user));
            $this->notices->customer($delivery->order_id, 'coming');
            $this->notices->admins("started-{$delivery->order_id}");
        }
    }

    public function stop(User $courier, int $id): void
    {
        $this->app->endTracking($courier, $id);
    }

    public function arrived(User $courier, int $id): void
    {
        $this->app->setStatus($courier, $id, 'arrived');
    }

    public function delivered(User $courier, int $id): void
    {
        $this->app->setStatus($courier, $id, 'delivered');
    }

    public function failed(User $courier, int $id, string $reason, ?string $note): void
    {
        $this->app->fail($courier, $id, $reason, $note);
    }

    public function locate(User $courier, int $id, float $latitude, float $longitude, ?float $accuracy): void
    {
        $this->app->saveLocation($courier, $id, $latitude, $longitude, $accuracy);
    }

    private function row(Delivery $d): array
    {
        $order = $d->order;
        $address = $order->address;
        $to = $this->app->destination($d);
        $place = implode('، ', array_filter([$address?->city, $address?->area, $address?->street_address]));
        $user = $order->user;
        $name = $address?->recipientName($user) ?? (string) $user?->full_name;
        $phone = $address?->recipientPhone($user) ?? (string) $user?->phone;

        return [
            'id'      => $d->id,
            'order'   => $order->id,
            'stage'   => $this->app->stage($d),
            'live'    => $this->app->tracking($d)['active'] && in_array($this->app->stage($d), ['out_for_delivery', 'arrived'], true),
            'failed'  => ($failed = FailedDelivery::of($d, $order)) ? ['reason' => $failed['ar'], 'note' => $failed['note'], 'time' => Arabic::time($failed['at'])] : null,
            'name'    => $name ?: 'زبون',
            'first'   => $address?->recipient_name ? strtok($name, ' ') : ($user?->first_name ?: 'الزبون'),
            'phone'   => $phone,
            'whatsapp' => Arabic::whatsapp($phone, $this->letter($d)),
            'place'   => $place,
            'details' => $address?->details,
            'notes'   => $d->delivery_notes,
            'to'      => $to ? ['lat' => $to['latitude'], 'lng' => $to['longitude']] : null,
            'road'    => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' . ($to ? "{$to['latitude']},{$to['longitude']}" : rawurlencode($place)),
            'total'   => (float) $order->total_price,
            'due'     => self::due($order),
            'paid'    => $order->payment?->status === 'paid',
            'waits'   => ShamCash::waits($order),
            'lines'   => $order->items->map(fn (OrderItem $i) => ['name' => $i->name_ar ?? 'منتج', 'size' => (string) $i->size_ar, 'qty' => (int) $i->quantity])->all(),
        ];
    }

    /** ما يدفعه الزبون بيده عند الاستلام (0 = دافع من قبل) */
    public static function due(Order $order): float
    {
        return AppCourier::due($order);
    }

    /** رسالة المندوب للزبون: يعرّف عن نفسه ومعها رابط التتبّع */
    private function letter(Delivery $d): string
    {
        return "مرحبا {$d->order->user?->first_name}، أنا {$d->courier?->first_name} مندوب عسل إسراء الملكي، وطلبك رقم {$d->order_id} معي.\nفيك تتابعني عالخريطة من هون:\n"
            . PublicLink::to('track.page', $d->track_token) . PublicLink::visitNote();
    }
}
