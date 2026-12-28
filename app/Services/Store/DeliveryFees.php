<?php

namespace App\Services\Store;

use App\Models\Order;
use App\Models\StoreSetting;
use Illuminate\Support\Facades\DB;

/**
 * رسوم التوصيل: سعر لكل محافظة، يغيّره الأدمن من اللوحة (المندوبين > رسوم التوصيل).
 * قبل أول حفظ تُقرأ من config/store.php. محافظة بلا سعر (null): المتجر يخبر الزبون وقت المراجعة. 0: مجاني.
 */
class DeliveryFees
{
    private const SETTING = 'delivery_fees';

    /** @return array<string, ?float> كل المحافظات بترتيبها */
    public function all(): array
    {
        $saved = StoreSetting::find(self::SETTING)?->value ?? config('store.delivery_fees');

        return array_map(fn ($fee) => is_numeric($fee) ? (float) $fee : null, array_replace(array_fill_keys(array_keys(config('store.cities')), null), array_intersect_key($saved, config('store.cities'))));
    }

    public function of(?string $city): ?float
    {
        return $this->all()[$city] ?? null;
    }

    /** @param array<string, ?float> $fees */
    public function save(array $fees): void
    {
        StoreSetting::updateOrCreate(['name' => self::SETTING], ['value' => $fees]);
    }

    /**
     * صحّح الزبون محافظة عنوانه وطلبه لسا قيد المراجعة: الرسوم تتبع المحافظة الجديدة.
     * من دفع أو أرسل تحويله يبقى مبلغه كما هو.
     */
    public function follow(Order $order, ?string $city): void
    {
        DB::transaction(function () use ($order, $city) {
            $payment = $order->payment()->lockForUpdate()->first();
            $fee = $this->of($city);
            if (! $payment || $payment->status !== 'pending' || $payment->sent_at !== null || $fee === $order->delivery_fee) {
                return;
            }
            $order->update(['delivery_fee' => $fee, 'total_price' => round((float) $order->total_price - (float) $order->delivery_fee + (float) $fee, 2)]);
            $payment->update(['amount' => $order->total_price]);
        });
    }

    /** جملة للزبون. @return array{ar:string, en:string} */
    public static function words(?float $fee, array $city): array
    {
        return match (true) {
            $fee === null => ['ar' => 'رسوم التوصيل بيخبرك فيها المتجر وقت مراجعة الطلب.', 'en' => 'The store confirms the delivery fee with you.'],
            $fee <= 0.0   => ['ar' => "التوصيل إلى {$city['ar']} مجاني.", 'en' => "Delivery to {$city['en']} is free."],
            default       => ['ar' => "رسوم التوصيل إلى {$city['ar']} " . number_format($fee) . ' ليرة.', 'en' => "Delivery to {$city['en']} costs " . number_format($fee) . ' SYP.'],
        };
    }

    /** كل الرسوم بجملة واحدة، للمساعد. @return array{ar:string, en:string} */
    public function summary(): array
    {
        $parts = ['ar' => [], 'en' => []];
        $unknown = false;
        foreach ($this->all() as $code => $fee) {
            $city = config("store.cities.{$code}");
            if ($fee === null) {
                $unknown = true;
                continue;
            }
            $parts['ar'][] = $city['ar'] . ' ' . ($fee > 0 ? number_format($fee) : 'مجاناً');
            $parts['en'][] = $city['en'] . ' ' . ($fee > 0 ? number_format($fee) : 'free');
        }
        if ($parts['ar'] === []) {
            return ['ar' => 'رسوم التوصيل غير مذكورة على الموقع، ويوضحها المتجر عند تأكيد الطلب.', 'en' => 'The store tells you the delivery fee when it confirms the order.'];
        }

        return [
            'ar' => 'رسوم التوصيل حسب المحافظة بالليرة الجديدة: ' . implode('، ', $parts['ar']) . '. تظهر في السلة بعد اختيار العنوان، وتُضاف إلى مجموع الطلب.' . ($unknown ? ' باقي المحافظات يوضح المتجر رسومها عند تأكيد الطلب.' : ''),
            'en' => 'Delivery fees by governorate (new SYP): ' . implode(', ', $parts['en']) . '. The fee shows in your cart once you choose an address and is added to the total.' . ($unknown ? ' For other governorates the store tells you the fee.' : ''),
        ];
    }
}
