<?php

namespace App\Services\Store\Database;

use App\Models\Address;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * الطلبات في قاعدة البيانات المحلية: orders + order_items + payments + deliveries،
 * مع خصم المخزون داخل قفل (lockForUpdate) حتى لا يُباع نفس المخزون مرتين.
 */
class DatabaseOrderService implements OrderService
{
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
            $variants = ProductVariant::with(['product', 'tierPrices'])
                ->whereIn('id', array_keys($quantities))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($variants->count() !== count($quantities)) {
                throw ValidationException::withMessages([
                    'items' => ['أحد المنتجات في السلة لم يعد متوفراً. يرجى تحديث الصفحة.'],
                ]);
            }

            $errors = [];
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                $name = trim($variant->product->name_ar . ' ' . $variant->weight_label);

                if (! $variant->product->is_active || ! $variant->is_active || (float) $variant->base_price <= 0) {
                    $errors[] = "«{$name}» غير متوفر حالياً. يرجى حذفه من السلة.";
                } elseif ($variant->stock_quantity < $qty) {
                    $errors[] = $variant->stock_quantity > 0
                        ? "الكمية المطلوبة من «{$name}» غير متوفرة (المتوفر: {$variant->stock_quantity})."
                        : "«{$name}» نفدت كميته حالياً.";
                }
            }
            if ($errors) {
                throw ValidationException::withMessages(['items' => $errors]);
            }

            $quoteId = $data['quote_id'] ?? null;
            if ($quoteId && ! DB::table('wholesale_quotes')->where('id', $quoteId)->where('user_id', $user->id)->where('status', 'accepted')->exists()) {
                throw ValidationException::withMessages(['quote_id' => ['عرض السعر غير صالح أو غير مقبول.']]);
            }

            $address = $this->resolveAddress($user, $data);

            $lines = [];
            $totalItems = 0;
            $totalPrice = 0.0;
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                $unitPrice = $variant->priceFor($user, $qty);
                $subtotal = round($unitPrice * $qty, 2);

                $totalItems += $qty;
                $totalPrice += $subtotal;
                $lines[] = compact('variant', 'qty', 'unitPrice', 'subtotal');
            }

            $order = Order::create([
                'user_id'        => $user->id,
                'address_id'     => $address->id,
                'quote_id'       => $quoteId,
                'total_items'    => $totalItems,
                'total_price'    => round($totalPrice, 2),
                'payment_method' => $paymentMethod,
                'order_status'   => 'pending',
            ]);

            foreach ($lines as $line) {
                OrderItem::create([
                    'order_id'           => $order->id,
                    'product_variant_id' => $line['variant']->id,
                    'quantity'           => $line['qty'],
                    'unit_price'         => $line['unitPrice'],
                    'subtotal'           => $line['subtotal'],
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
            ]);

            return [$order, $address, $lines];
        });

        return [
            'id'             => $order->id,
            'total_items'    => (int) $order->total_items,
            'total_price'    => (float) $order->total_price,
            'payment_method' => $order->payment_method,
            'whatsapp_url'   => $this->whatsappUrl($user, $order, $address, $lines),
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
        return $user->orders()
            ->with(['items.variant.product', 'address', 'payment', 'delivery'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->through(fn (Order $order) => [
                'id'             => $order->id,
                'status'         => $order->order_status,
                'createdAt'      => $order->created_at,
                'totalItems'     => (int) $order->total_items,
                'totalPrice'     => (float) $order->total_price,
                'paymentMethod'  => $order->payment_method,
                'paymentStatus'  => $order->payment?->status,
                'deliveryStatus' => $order->delivery?->delivery_status,
                'canCancel'      => $order->order_status === 'pending',
                'address'        => $order->address ? [
                    'label'  => $order->address->label,
                    'city'   => $order->address->city,
                    'street' => $order->address->street_address,
                ] : null,
                'items'          => $order->items->map(function (OrderItem $item) {
                    $variant = $item->variant;
                    $product = $variant?->product;

                    return [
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
            ]);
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

            foreach ($order->items as $item) {
                ProductVariant::whereKey($item->product_variant_id)->lockForUpdate()->increment('stock_quantity', $item->quantity);
            }

            $order->update(['order_status' => 'cancelled']);
            $order->payment()->where('status', 'pending')->update(['status' => 'failed']);
            $order->delivery()->where('delivery_status', 'pending_assignment')->update([
                'delivery_status' => 'failed',
                'delivery_notes'  => 'ألغى الزبون الطلب قبل التأكيد.',
            ]);

            return self::CANCELLED;
        });
    }

    /**
     * العنوان المحفوظ المختار، أو عنوان جديد (يُعاد استخدامه إن كان مطابقاً لعنوان سابق).
     */
    private function resolveAddress(User $user, array $data): Address
    {
        if (! empty($data['address_id'])) {
            $address = Address::where('user_id', $user->id)->find($data['address_id']);
            if (! $address) {
                throw ValidationException::withMessages(['address_id' => ['عنوان التوصيل غير صالح.']]);
            }

            return $address;
        }

        $city = trim((string) ($data['city'] ?? ''));
        $street = trim((string) ($data['street_address'] ?? ''));

        $existing = Address::where('user_id', $user->id)
            ->where('city', $city)
            ->where('street_address', $street)
            ->first();

        if ($existing) {
            return $existing;
        }

        $isFirst = ! Address::where('user_id', $user->id)->exists();

        return Address::create([
            'user_id'        => $user->id,
            'label'          => $isFirst ? 'العنوان الأساسي' : 'عنوان توصيل',
            'city'           => $city,
            'street_address' => $street,
            'is_default'     => $isFirst,
        ]);
    }

    private function whatsappUrl(User $user, Order $order, Address $address, array $lines): string
    {
        $currency = config('store.currency.ar');
        $profile = $user->businessProfile;
        $customerType = $profile
            ? $profile->typeLabel() . ($profile->isApproved() ? '' : ' (بانتظار الاعتماد)')
            : 'زبون عادي';
        $payment = config("store.payment_methods.{$order->payment_method}.ar", $order->payment_method);

        $text = [
            "طلب جديد رقم: #{$order->id}",
            "الاسم: {$user->full_name}",
            "الهاتف: {$user->phone}",
            "نوع الزبون: {$customerType}",
            "العنوان: {$address->city} - {$address->street_address}",
            "طريقة الدفع: {$payment}",
            '--------------------',
        ];

        foreach ($lines as $line) {
            $variant = $line['variant'];
            $text[] = "- {$variant->product->name_ar} / {$variant->weight_label} × {$line['qty']} = "
                . number_format($line['subtotal']) . " {$currency}";
        }

        $text[] = '--------------------';
        $text[] = "عدد القطع: {$order->total_items}";
        $text[] = 'الإجمالي: ' . number_format((float) $order->total_price) . " {$currency}";

        return 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode(implode("\n", $text));
    }
}
