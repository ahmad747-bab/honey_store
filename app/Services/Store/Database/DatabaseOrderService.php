<?php

namespace App\Services\Store\Database;

use App\Models\Address;
use App\Models\Delivery;
use App\Models\HiveReward;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusEvent;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Store\Contracts\OrderService;
use App\Services\Store\DeliveryFees;
use App\Services\Store\PriceChanged;
use App\Services\Store\ShamCash;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * الطلبات في قاعدة البيانات المحلية: orders + order_items + payments + deliveries،
 * مع خصم المخزون داخل قفل (lockForUpdate) حتى لا يُباع نفس المخزون مرتين.
 */
class DatabaseOrderService implements OrderService
{
    use NormalizesAddresses;

    public function __construct(private readonly ShamCash $shamCash, private readonly DeliveryFees $fees)
    {
    }

    public function place(User $user, array $data): array
    {
        $user->loadMissing('businessProfile');

        // دمج الأسطر المكررة لنفس العبوة
        $quantities = [];
        foreach ($data['items'] as $item) {
            $id = (int) $item['product_variant_id'];
            $quantities[$id] = ($quantities[$id] ?? 0) + (int) $item['quantity'];
        }

        $paymentMethod = $data['payment_method'] ?? 'cash_on_delivery';
        $this->cancelUnpaid();   // كميات الطلبات التي لم تُدفع ترجع قبل فحص المخزون

        [$order, $address, $lines] = DB::transaction(function () use ($user, $data, $quantities, $paymentMethod) {
            $this->checkLimit($user, array_sum($quantities));

            $variants = ProductVariant::with(['product.runningOffers', 'tierPrices'])
                ->whereIn('id', array_keys($quantities))
                ->orderBy('id') // نفس ترتيب القفل دائماً، فلا يعلق طلبان متزامنان ببعضهما
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($variants->count() !== count($quantities)) {
                throw ValidationException::withMessages([
                    'items' => [__('أحد المنتجات في السلة لم يعد متوفراً. يرجى تحديث الصفحة.')],
                ]);
            }

            $errors = [];
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                // اسم المنتج بلغة الزبون في رسائل الخطأ
                $name = app()->getLocale() === 'en'
                    ? trim($variant->product->name_en . ' ' . ($variant->weight_label_en ?: $variant->weight_label))
                    : trim($variant->product->name_ar . ' ' . $variant->weight_label);

                if (! $variant->product->is_active || ! $variant->is_active || (float) $variant->base_price <= 0) {
                    $errors[] = __('«:name» غير متوفر حالياً. يرجى حذفه من السلة.', ['name' => $name]);
                } elseif ($variant->stock_quantity < $qty) {
                    $errors[] = $variant->stock_quantity > 0
                        ? __('الكمية المطلوبة من «:name» غير متوفرة (المتوفر: :qty).', ['name' => $name, 'qty' => $variant->stock_quantity])
                        : __('«:name» نفدت كميته حالياً.', ['name' => $name]);
                }
            }
            if ($errors) {
                throw ValidationException::withMessages(['items' => $errors]);
            }

            $quoteId = $data['quote_id'] ?? null;
            if ($quoteId && ! DB::table('wholesale_quotes')->where('id', $quoteId)->where('user_id', $user->id)->where('status', 'accepted')->exists()) {
                throw ValidationException::withMessages(['quote_id' => [__('عرض السعر غير صالح أو غير مقبول.')]]);
            }

            $address = $this->resolveAddress($user, $data);

            $lines = [];
            $totalItems = 0;
            $totalPrice = 0.0;
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                ['price' => $unitPrice, 'offer' => $offer] = $variant->pricing($user, $qty);
                $subtotal = round($unitPrice * $qty, 2);

                $totalItems += $qty;
                $totalPrice += $subtotal;
                $lines[] = compact('variant', 'qty', 'unitPrice', 'subtotal', 'offer');
            }

            // مكافأة "خليتي" من التطبيق: خصم على المجموع يُستعمل مرة واحدة
            $reward = empty($data['hive_reward_id']) ? null
                : HiveReward::where('user_id', $user->id)->whereNull('order_id')->lockForUpdate()->find($data['hive_reward_id']);
            $discount = $reward?->discountOn($totalPrice) ?? 0.0;
            $fee = $this->fees->of($address->city_code);
            $total = round($totalPrice - $discount + (float) $fee, 2);

            if (isset($data['expected_total']) && abs((float) $data['expected_total'] - $total) >= 0.01) {
                throw new PriceChanged($total, collect($lines)->mapWithKeys(fn ($l) => [$l['variant']->id => ['price' => $l['unitPrice'], 'base' => (float) $l['variant']->base_price]])->all(), $fee);
            }

            $order = Order::create([
                'user_id'        => $user->id,
                'address_id'     => $address->id,
                'quote_id'       => $quoteId,
                'total_items'    => $totalItems,
                'total_price'    => $total,
                'discount_amount' => $discount,
                'delivery_fee'   => $fee,
                'payment_method' => $paymentMethod,
                'order_status'   => 'pending',
            ]);
            $reward?->update(['order_id' => $order->id]);

            foreach ($lines as $line) {
                OrderItem::create(OrderItem::names($line['variant']) + [
                    'order_id'           => $order->id,
                    'product_variant_id' => $line['variant']->id,
                    'quantity'           => $line['qty'],
                    'unit_price'         => $line['unitPrice'],
                    'subtotal'           => $line['subtotal'],
                    'unit_cost'          => $line['variant']->cost(),   // كلفة وقت البيع، لحساب الربح
                    'cost_estimated'     => $line['variant']->costIsEstimated(),
                    'offer_id'           => $line['offer']?->id,
                ]);
                $line['variant']->decrement('stock_quantity', $line['qty']);
            }

            Payment::create([
                'order_id'       => $order->id,
                'payment_method' => $paymentMethod,
                'amount'         => $order->total_price,
                'status'         => 'pending',
            ]);

            Delivery::create([
                'order_id'        => $order->id,
                'delivery_status' => 'pending_assignment',
                'delivery_notes'  => isset($data['delivery_notes']) && trim((string) $data['delivery_notes']) !== '' ? trim((string) $data['delivery_notes']) : null,
            ]);

            OrderStatusEvent::create(['order_id' => $order->id, 'status' => 'pending']);

            return [$order, $address, $lines];
        });

        return [
            'id'             => $order->id,
            'total_items'    => (int) $order->total_items,
            'total_price'    => (float) $order->total_price,
            'delivery_fee'   => $order->delivery_fee,
            'payment_method' => $order->payment_method,
            'address'        => $this->addressView($address),
            'track_url'      => route('track.page', $order->delivery->track_token),
            'pay_url'        => $order->payment_method === ShamCash::METHOD ? route('account.orders.pay', $order->id) : null,
            'whatsapp_url'   => $this->whatsappUrl($user, $order, $address, $lines, $data['delivery_notes'] ?? null),
            'items'          => array_map(fn ($line) => [
                'product_variant_id' => $line['variant']->id,
                'name_ar'            => $line['variant']->product->name_ar,
                'name_en'            => $line['variant']->product->name_en,
                'quantity'           => $line['qty'],
                'unit_price'         => $line['unitPrice'],
                'subtotal'           => $line['subtotal'],
            ], $lines),
        ];
    }

    public function forUser(User $user, int $perPage = 10): LengthAwarePaginator
    {
        return $this->ordersOf($user)->paginate($perPage)->through(fn (Order $order) => $this->orderView($order));
    }

    public function find(User $user, int $orderId): ?array
    {
        $order = $this->ordersOf($user)->whereKey($orderId)->first();

        return $order ? $this->orderView($order) : null;
    }

    public function recent(User $user, int $limit): array
    {
        return $this->ordersOf($user)->limit($limit)->get()->map(fn (Order $order) => $this->orderView($order))->all();
    }

    private function ordersOf(User $user)
    {
        return $user->orders()
            ->with(['items.variant.product', 'address', 'payment', 'delivery', 'events'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    private function orderView(Order $order): array
    {
        return [
            'id'             => $order->id,
            'status'         => $order->order_status,
            'createdAt'      => $order->created_at,
            'totalItems'     => (int) $order->total_items,
            'totalPrice'     => (float) $order->total_price,
            'discount'       => (float) $order->discount_amount,
            'deliveryFee'    => $order->delivery_fee,   // داخلة في المجموع. null: المتجر يخبر الزبون بها
            'paymentMethod'  => $order->payment_method,
            'paymentStatus'  => $order->payment?->status,
            'paidAt'         => $order->payment?->paid_at,
            'transfer'       => $this->shamCash->transfer($order),   // شام كاش فقط
            'payBefore'      => $this->shamCash->payBefore($order),
            'refund'         => $this->shamCash->refund($order),
            'paymentNote'    => $this->shamCash->note($order),
            'deliveryStatus' => $order->delivery?->delivery_status,
            'trackToken'     => $order->delivery?->track_token,
            'canCancel'      => $order->order_status === 'pending',
            'address'        => $order->address ? $this->addressView($order->address) : null,
            'deliveryNotes'  => $order->delivery?->delivery_notes,
            'assignedAt'     => $order->delivery?->assigned_at,
            'deliveredAt'    => $order->delivery?->delivered_at,
            // آخر وقت لكل حالة (للخط الزمني)
            'events'         => $order->events->mapWithKeys(fn (OrderStatusEvent $e) => [$e->status => $e->created_at])->all(),
            'items'          => $order->items->map(function (OrderItem $item) {
                $variant = $item->variant;
                $product = $variant?->product;

                return [
                    'variantId' => (int) $item->product_variant_id,   // لـ "رجّعلي طلبي الماضي" بالمساعد
                    'nameAr'    => $item->name_ar ?? '—',
                    'nameEn'    => $item->name_en,
                    'sizeAr'    => $item->size_ar ?? '',
                    'sizeEn'    => $item->size_en,
                    'quantity'  => (int) $item->quantity,
                    'unitPrice' => (float) $item->unit_price,
                    'subtotal'  => (float) $item->subtotal,
                    'image'     => ($variant?->image_url ?: $product?->image_url) ? asset($variant?->image_url ?: $product?->image_url) : null,
                ];
            })->all(),
        ];
    }

    public function cancel(User $user, int $orderId): string
    {
        return DB::transaction(function () use ($user, $orderId) {
            // قفل الطلب لمنع إلغاء مزدوج أو تغيير حالته بالتزامن
            $order = Order::whereKey($orderId)->where('user_id', $user->id)->lockForUpdate()->first();
            if (! $order) {
                return self::NOT_FOUND;
            }
            if ($order->order_status !== 'pending') {
                return self::NOT_CANCELLABLE;
            }

            foreach ($order->items->sortBy('product_variant_id') as $item) {
                ProductVariant::whereKey($item->product_variant_id)->lockForUpdate()->increment('stock_quantity', $item->quantity);
            }

            $order->update(['order_status' => 'cancelled']);
            $this->returnReward($order);
            OrderStatusEvent::create(['order_id' => $order->id, 'status' => 'cancelled', 'note' => 'customer']);
            $this->dropUnpaid($order);
            $order->delivery()->where('delivery_status', 'pending_assignment')->update([
                'delivery_status' => 'failed',
                'delivery_notes'  => 'ألغى الزبون الطلب قبل التجهيز.',
            ]);

            return self::CANCELLED;
        });
    }

    public function setStatus(int $orderId, string $status, ?string $note = null): string
    {
        if (! array_key_exists($status, config('store.order_statuses')) || $status === 'pending') {
            return self::STATUS_INVALID;
        }

        return DB::transaction(function () use ($orderId, $status, $note) {
            $order = Order::whereKey($orderId)->lockForUpdate()->first();
            if (! $order) {
                return self::NOT_FOUND;
            }
            if (in_array($order->order_status, ['delivered', 'cancelled'], true)) {
                return self::STATUS_LOCKED;
            }
            if ($order->order_status === $status) {
                return self::STATUS_UPDATED;
            }

            $order->update(['order_status' => $status]);
            OrderStatusEvent::create(['order_id' => $order->id, 'status' => $status, 'note' => $note ?: 'store']);

            match ($status) {
                'out_for_delivery' => $order->delivery()->update([
                    'delivery_status' => 'on_the_way',
                    'assigned_at'     => DB::raw('COALESCE(assigned_at, NOW())'),
                ]),
                'delivered' => (function () use ($order) {
                    $order->delivery()->update(['delivery_status' => 'delivered', 'delivered_at' => now()]);
                    // الدفع عند الاستلام: يُعتبر مدفوعاً عند التسليم، والكاش صار مع المندوب
                    $order->payment()->where('status', 'pending')->where('payment_method', 'cash_on_delivery')
                        ->update(['status' => 'paid', 'paid_at' => now(), 'collected_by' => $order->delivery()->value('courier_id')]);
                })(),
                'cancelled' => (function () use ($order) {
                    $this->returnReward($order);
                    foreach ($order->items->sortBy('product_variant_id') as $item) {
                        ProductVariant::whereKey($item->product_variant_id)->lockForUpdate()->increment('stock_quantity', $item->quantity);
                    }
                    $this->dropUnpaid($order);
                    $order->delivery()->whereNotIn('delivery_status', ['delivered', 'failed'])->update(['delivery_status' => 'failed']);
                })(),
                default => null,
            };

            return self::STATUS_UPDATED;
        });
    }

    public function cancelUnpaid(): int
    {
        $hours = (int) config('store.order_limits.unpaid_hours');
        $late = Order::where('order_status', 'pending')->where('payment_method', ShamCash::METHOD)
            ->whereHas('payment', fn ($q) => $q->where('status', 'pending')->whereNull('sent_at')->whereRaw('COALESCE(payments.not_found_at, orders.created_at) <= ?', [now()->subHours($hours)]))
            ->orderBy('id')->pluck('id');

        return $late->filter(fn (int $id) => DB::transaction(function () use ($id, $hours) {
            $order = Order::whereKey($id)->lockForUpdate()->first();
            $before = $order ? $this->shamCash->payBefore($order) : null;

            // حوّل أو تغيّر الطلب قبل لحظة: لا نلمسه
            return $before?->isPast() && $this->setStatus($id, 'cancelled', ShamCash::EXPIRED . "ما وصل تحويل شام كاش خلال {$hours} ساعة") === self::STATUS_UPDATED;
        }))->count();
    }

    /** زبون عادي: عدد محدود من القطع بكل طلباته الناطرة مراجعة. الحساب التجاري المعتمد يطلب ما يشاء */
    private function checkLimit(User $user, int $pieces): void
    {
        if ($user->businessProfile?->isApproved()) {
            return;
        }
        User::whereKey($user->id)->lockForUpdate()->value('id');   // طلبين بنفس اللحظة: واحد ورا التاني
        $limit = (int) config('store.order_limits.pieces');
        $waiting = (int) $user->orders()->where('order_status', 'pending')->sum('total_items');
        if ($waiting + $pieces > $limit) {
            throw ValidationException::withMessages(['limit' => [$pieces > $limit
                ? __('أقصى كمية في الطلب الواحد :limit قطعة. للكميات الأكبر راسلنا على واتساب أو افتح حساباً تجارياً.', ['limit' => $limit])
                : __('قطع طلباتك التي تنتظر المراجعة: :waiting، والحد الأقصى :limit. انتظر حتى نبدأ بتجهيزها، أو راسلنا على واتساب.', ['waiting' => $waiting, 'limit' => $limit])]]);
        }
    }

    /** طلب ملغى: دفعته التي لم تصل تسقط. من قال إنه حوّل تبقى دفعته ناطرة حتى يفتّش المتجر حسابه (ShamCash::refund) */
    private function dropUnpaid(Order $order): void
    {
        $order->payment()->where('status', 'pending')->whereNull('sent_at')->update(['status' => 'failed']);
    }

    /** طلب ملغى: مكافأة الخلية ترجع للزبون */
    private function returnReward(Order $order): void
    {
        HiveReward::where('order_id', $order->id)->update(['order_id' => null]);
    }

    /**
     * العنوان المحفوظ المختار، أو عنوان جديد (يُعاد استخدامه إن كان مطابقاً لعنوان سابق).
     * العنوان الجديد يُحفظ في حساب الزبون، وأول عنوان يصبح الافتراضي.
     */
    private function resolveAddress(User $user, array $data): Address
    {
        if (! empty($data['address_id'])) {
            $address = Address::where('user_id', $user->id)->find($data['address_id']);
            if (! $address) {
                throw ValidationException::withMessages(['address_id' => [__('عنوان التوصيل غير صالح.')]]);
            }

            return $address;
        }

        $attributes = $this->addressAttributes($data);

        $existing = Address::where('user_id', $user->id)
            ->where('city_code', $attributes['city_code'])
            ->where('area', $attributes['area'])
            ->where('street_address', $attributes['street_address'])
            ->first();

        if ($existing) {
            // تحديث الموقع على الخريطة أو التفاصيل إن أضافها الزبون الآن
            $existing->update(array_filter([
                'latitude'  => $attributes['latitude'],
                'longitude' => $attributes['longitude'],
                'details'   => $attributes['details'],
            ], fn ($v) => $v !== null));

            return $existing;
        }

        $isFirst = ! Address::where('user_id', $user->id)->exists();

        return Address::create($attributes + [
            'user_id'    => $user->id,
            'label'      => $isFirst ? __('العنوان الأساسي') : __('عنوان توصيل'),
            'is_default' => $isFirst,
        ]);
    }

    private function whatsappUrl(User $user, Order $order, Address $address, array $lines, ?string $notes = null): string
    {
        $currency = config('store.currency.ar');
        $profile = $user->businessProfile;
        $customerType = $profile
            ? $profile->typeLabel() . ($profile->isApproved() ? '' : ' (بانتظار الاعتماد)')
            : 'زبون عادي';
        $payment = config("store.payment_methods.{$order->payment_method}.ar", $order->payment_method);
        $place = implode(' - ', array_filter([$address->city, $address->area, $address->street_address]));

        $text = [
            "طلب جديد رقم: #{$order->id}",
            "الاسم: {$user->full_name}",
            "الهاتف: {$user->phone}",
            "نوع الزبون: {$customerType}",
            "العنوان: {$place}",
        ];
        if ($address->details) {
            $text[] = "تفاصيل: {$address->details}";
        }
        if ($address->latitude !== null && $address->longitude !== null) {
            $text[] = "الموقع على الخريطة: https://www.openstreetmap.org/?mlat={$address->latitude}&mlon={$address->longitude}#map=18/{$address->latitude}/{$address->longitude}";
        }
        if ($notes && trim($notes) !== '') {
            $text[] = 'ملاحظة للمندوب: ' . trim($notes);
        }
        $text[] = "طريقة الدفع: {$payment}";
        $text[] = '--------------------';

        foreach ($lines as $line) {
            $variant = $line['variant'];
            $text[] = "- {$variant->product->name_ar} / {$variant->weight_label} × {$line['qty']} = "
                . number_format($line['subtotal']) . " {$currency}";
        }

        $text[] = '--------------------';
        $text[] = "عدد القطع: {$order->total_items}";
        if ($order->discount_amount > 0) {
            $text[] = 'خصم خليتي: -' . number_format($order->discount_amount) . " {$currency}";
        }
        $text[] = 'التوصيل: ' . match (true) {
            $order->delivery_fee === null => 'يحدده المتجر',
            $order->delivery_fee > 0      => number_format($order->delivery_fee) . " {$currency}",
            default                       => 'مجاني',
        };
        $text[] = 'الإجمالي: ' . number_format((float) $order->total_price) . " {$currency}";

        return 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode(implode("\n", $text));
    }
}
