<?php

namespace App\Services\Delivery;

use App\Models\Delivery;
use App\Models\OrderItem;
use App\Services\MobileApp\AppCourier;
use App\Support\Arabic;
use Illuminate\Support\Carbon;

/**
 * تتبّع الزبون لطلبه من رابط خاص بالطلب (بلا حساب)، ونفسه داخل «طلباتي».
 * موقع المندوب يظهر فقط وهو متوجّه لهذا الزبون، ولا يظهر عنوان الزبون لأن الرابط ممكن ينتقل لغيره.
 */
class OrderTracking
{
    private const STEPS = ['pending' => 1, 'preparing' => 2, 'out_for_delivery' => 3, 'delivered' => 4];

    public function __construct(private readonly AppCourier $courier)
    {
    }

    /** الحالة الآن: تطلبها الخريطة كل بضع ثوانٍ */
    public function live(string $token): ?array
    {
        $delivery = $this->find($token);

        return $delivery ? $this->state($delivery) : null;
    }

    /** الصفحة الكاملة: الحالة مع محتويات الطلب */
    public function page(string $token): ?array
    {
        $delivery = $this->find($token);
        if (! $delivery) {
            return null;
        }
        $order = $delivery->order->load('items.variant.product');

        return [
            'state' => $this->state($delivery),
            'total' => (float) $order->total_price,
            'lines' => $order->items->map(fn (OrderItem $i) => [
                'ar' => implode('، ', array_filter([$i->variant?->product?->name_ar ?? 'منتج', $i->variant?->weight_label])),
                'en' => implode(', ', array_filter([$i->variant?->product?->name_en ?: $i->variant?->product?->name_ar, $i->variant?->weight_label_en ?: $i->variant?->weight_label])),
                'qty' => (int) $i->quantity,
            ])->all(),
        ];
    }

    private function find(string $token): ?Delivery
    {
        return Delivery::with('order.address', 'order.payment', 'order.events', 'courier')->where('track_token', $token)->first();
    }

    private function state(Delivery $d): array
    {
        $order = $d->order;
        $out = $order->order_status === 'out_for_delivery';
        $live = $out ? $this->courier->forOrder($order->id) : null;
        $active = (bool) ($live['active'] ?? false);
        $failed = FailedDelivery::of($d, $order);
        $stage = match (true) {
            ! $out                                     => $order->order_status,
            $failed !== null                           => 'failed',
            $d->delivery_status === 'arrived'          => 'arrived',
            $active                                    => 'coming',
            default                                    => 'waiting',
        };
        $point = $active ? $live['location'] : null;
        $to = $out ? $this->courier->destination($d) : null;
        $name = $d->courier?->first_name;
        $due = CourierPortal::due($order);

        return [
            'order'   => $order->id,
            'status'  => $order->order_status,
            'stage'   => $stage,
            'step'    => self::STEPS[$order->order_status] ?? 0,
            'times'   => (object) $order->events->mapWithKeys(fn ($e) => [$e->status => $e->created_at->copy()->timezone(config('store.timezone'))->format('H:i')])->all(),
            'live'    => $active,
            ...$this->words($stage, $name, $point !== null, $due, $failed),
            'minutes' => $stage === 'coming' && ! ($point['isStale'] ?? true) ? $live['minutes'] : null,
            'courier' => $out && $d->courier ? ['name' => $d->courier->full_name, 'phone' => (string) $d->courier->phone, 'whatsapp' => Arabic::whatsapp($d->courier->phone, "مرحبا {$name}، بخصوص الطلب رقم {$order->id}")] : null,
            'at'      => $point ? ['lat' => $point['latitude'], 'lng' => $point['longitude'], 'accuracy' => $point['accuracy']] : null,
            'age'     => $point ? (int) abs(Carbon::parse($point['recordedAt'])->diffInSeconds(now())) : null,
            'stale'   => (bool) ($point['isStale'] ?? false),
            'to'      => $to ? ['lat' => $to['latitude'], 'lng' => $to['longitude']] : null,
            'due'     => $out ? $due : 0,
        ];
    }

    /** @return array{title: array{ar:string, en:string}, text: array{ar:string, en:string}} */
    private function words(string $stage, ?string $name, bool $seen, float $due, ?array $failed): array
    {
        $ar = $name ? "المندوب {$name}" : 'المندوب';
        $en = $name ?: 'The courier';
        $cash = number_format($due);
        [$titleAr, $titleEn, $textAr, $textEn] = match ($stage) {
            'pending'   => ['استلمنا طلبك', 'We received your order', 'نراجعه الآن ونبدأ تجهيزه قريباً.', 'We are reviewing it and will start preparing it soon.'],
            'preparing' => ['طلبك قيد التجهيز', 'Your order is being prepared', 'سيخرج مع المندوب قريباً.', 'It will leave with the courier soon.'],
            'waiting'   => ["طلبك مع {$ar}", "Your order is with {$en}", 'عندما يتوجه إليك ستراه على الخريطة هنا.', 'When it is your turn, you will see the courier on the map here.'],
            'coming'    => ["{$ar} في الطريق إليك", "{$en} is on the way to you", $seen ? 'تابعه على الخريطة لحظة بلحظة.' : 'ننتظر أول إشارة من موقعه.', $seen ? 'Follow the courier live on the map.' : 'Waiting for the first location signal.'],
            'arrived'   => ["{$ar} وصل إليك", "{$en} has arrived", $due > 0 ? "جهّز {$cash} ليرة نقداً." : 'طلبك مدفوع، ما عليك إلا استلامه.', $due > 0 ? "Please have {$cash} SYP in cash ready." : 'Your order is paid. Just pick it up.'],
            'failed'    => ['لم نتمكن من تسليم طلبك', 'We could not deliver your order', $failed['customer']['ar'], $failed['customer']['en']],
            'delivered' => ['وصل طلبك', 'Your order was delivered', 'صحتين وعافية! شكراً لاختيارك عسل إسراء الملكي.', 'Enjoy! Thank you for choosing Esraa Royal Honey.'],
            default     => ['أُلغي هذا الطلب', 'This order was cancelled', 'إن كان بالغلط، تواصل معنا على واتساب.', 'If this was a mistake, contact us on WhatsApp.'],
        };

        return ['title' => ['ar' => $titleAr, 'en' => $titleEn], 'text' => ['ar' => $textAr, 'en' => $textEn]];
    }
}
