<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        // المستخدم دائماً من الجلسة، وليس من بيانات الطلب
        $user = $request->user();
        $user->loadMissing('businessProfile');

        $validated = $request->validate([
            'address_id' => [
                'required',
                'integer',
                Rule::exists('addresses', 'id')->where('user_id', $user->id),
            ],
            'quote_id' => [
                'nullable',
                'integer',
                Rule::exists('wholesale_quotes', 'id')
                    ->where('user_id', $user->id)
                    ->where('status', 'accepted'),
            ],
            'payment_method' => [
                'nullable',
                'string',
                Rule::in(['cash_on_delivery', 'online_gateway', 'bank_transfer']),
            ],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ], [
            'address_id.exists' => 'عنوان التوصيل غير صالح.',
            'quote_id.exists'   => 'عرض السعر غير صالح أو غير مقبول.',
        ]);

        // دمج الأسطر المكررة لنفس العبوة
        $quantities = [];
        foreach ($validated['items'] as $item) {
            $id = (int) $item['product_variant_id'];
            $quantities[$id] = ($quantities[$id] ?? 0) + (int) $item['quantity'];
        }

        $variants = ProductVariant::with('product')->whereIn('id', array_keys($quantities))->get()->keyBy('id');

        foreach ($variants as $variant) {
            if (! $variant->product?->is_active) {
                throw ValidationException::withMessages([
                    'items' => 'أحد المنتجات المختارة غير متاح حالياً.',
                ]);
            }
        }

        $preparedItems = [];
        $totalItems = 0;
        $totalPrice = 0.0;

        foreach ($quantities as $variantId => $qty) {
            $variant = $variants[$variantId];
            $unitPrice = $variant->priceFor($user, $qty);
            $lineSubtotal = round($unitPrice * $qty, 2);

            $totalItems += $qty;
            $totalPrice += $lineSubtotal;

            $preparedItems[] = [
                'product_variant_id' => $variant->id,
                'quantity'           => $qty,
                'unit_price'         => $unitPrice,
                'subtotal'           => $lineSubtotal,
                'product_name'       => trim($variant->product->name_ar . ' ' . $variant->weight_label),
            ];
        }

        $order = DB::transaction(function () use ($user, $validated, $preparedItems, $totalItems, $totalPrice) {
            $order = Order::create([
                'user_id'        => $user->id,
                'address_id'     => $validated['address_id'],
                'quote_id'       => $validated['quote_id'] ?? null,
                'total_items'    => $totalItems,
                'total_price'    => round($totalPrice, 2),
                'payment_method' => $validated['payment_method'] ?? 'cash_on_delivery',
                'order_status'   => 'pending',
            ]);

            foreach ($preparedItems as $prepared) {
                OrderItem::create([
                    'order_id'           => $order->id,
                    'product_variant_id' => $prepared['product_variant_id'],
                    'quantity'           => $prepared['quantity'],
                    'unit_price'         => $prepared['unit_price'],
                    'subtotal'           => $prepared['subtotal'],
                ]);
            }

            return $order;
        });

        $profile = $user->businessProfile;
        $segmentLabel = $profile
            ? $profile->typeLabel() . ($profile->isApproved() ? '' : ' (بانتظار الاعتماد)')
            : 'زبون عادي';

        $lines = [
            "طلب جديد رقم: #{$order->id}",
            "الاسم: {$user->full_name}",
            "الهاتف: {$user->phone}",
            "نوع الزبون: {$segmentLabel}",
            "عدد القطع: {$order->total_items}",
            "الإجمالي: {$order->total_price}",
        ];

        foreach ($preparedItems as $row) {
            $lines[] = "- {$row['product_name']} × {$row['quantity']} (الإجمالي الفرعي: {$row['subtotal']})";
        }

        $whatsappUrl = 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode(implode("\n", $lines));

        return redirect()->away($whatsappUrl);
    }
}
