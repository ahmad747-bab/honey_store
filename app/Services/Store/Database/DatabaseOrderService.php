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

    public function __construct(private readonly ShamCash $shamCash)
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

        [$order, $address, $lines] = DB::transaction(function () use ($user, $data, $quantities, $paymentMethod) {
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

            $order = Order::create([
                'user_id'        => $user->id,
                'address_id'     => $address->id,
                'quote_id'       => $quoteId,
                'total_items'    => $totalItems,
                'total_price'    => round($totalPrice - $discount, 2),
                'discount_amount' => $discount,
                'payment_method' => $paymentMethod,
                'order_status'   => 'pending',
            ]);
            $reward?->update(['order_id' => $order->id]);

            foreach ($lines as $line) {
                OrderItem::create([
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
            'paymentMethod'  => $order->payment_method,
            'paymentStatus'  => $order->payment?->status,
            'paidAt'         => $order->payment?->paid_at,
            'transfer'       => $this->shamCash->transfer($order),   // شام كاش فقط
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
                    'nameAr'    => $product?->name_ar ?? '—',
                    'nameEn'    => $product?->name_en,
                    'sizeAr'    => $variant?->weight_label ?? '',
                    'sizeEn'    => $variant?->weight_label_en,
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
            $order->payment()->where('status', 'pending')->update(['status' => 'failed']);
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
                    $order->payment()->where('status', 'pending')->update(['status' => 'failed']);
                    $order->delivery()->whereNotIn('delivery_status', ['delivered', 'failed'])->update(['delivery_status' => 'failed']);
                })(),
                default => null,
            };

            return self::STATUS_UPDATED;
        });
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
        $text[] = 'الإجمالي: ' . number_format((float) $order->total_price) . " {$currency}";

        return 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode(implode("\n", $text));
    }
}
