<?php

namespace App\Http\Controllers;

use App\Models\BusinessProfile;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'address_id' => ['required', 'integer', 'exists:addresses,id'],
            'quote_id' => ['nullable', 'integer', 'exists:wholesale_quotes,id'],
            'payment_method' => [
                'nullable',
                'string',
                Rule::in(['cash_on_delivery', 'online_gateway', 'bank_transfer']),
            ],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
        ]);

        // تحديد شريحة المستخدم: تاجر، صيدلي، أو زبون عادي
        $businessProfile = BusinessProfile::where('user_id', $validated['user_id'])->first();
        $segment = $businessProfile?->business_type ?? 'regular'; // 'merchant' | 'pharmacist' | 'regular'

        $segmentLabel = match ($segment) {
            'merchant' => 'تاجر',
            'pharmacist' => 'صيدلي',
            default => 'زبون عادي',
        };

        $order = DB::transaction(function () use ($validated, $segment) {
            $totalItems = 0;
            $totalPrice = 0;
            $preparedItems = [];

            foreach ($validated['items'] as $item) {
                $variant = ProductVariant::with('product')->findOrFail($item['product_variant_id']);
                $qty = (int) $item['quantity'];

                $unitPrice = (float) ($variant->price ?? $variant->unit_price ?? 0);

                if ($segment === 'pharmacist') {
                    $unitPrice = round($unitPrice * 0.90, 2);
                } elseif ($segment === 'merchant') {
                    $unitPrice = round($unitPrice * 0.85, 2);
                }

                $lineSubtotal = round($unitPrice * $qty, 2);

                $totalItems += $qty;
                $totalPrice += $lineSubtotal;

                $preparedItems[] = [
                    'product_variant_id' => $variant->id,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'subtotal' => $lineSubtotal,
                    'product_name' => $variant->product->name ?? ('Variant #' . $variant->id),
                ];
            }

            $order = Order::create([
                'user_id' => $validated['user_id'],
                'address_id' => $validated['address_id'],
                'quote_id' => $validated['quote_id'] ?? null,
                'total_items' => $totalItems,
                'total_price' => round($totalPrice, 2),
                'payment_method' => $validated['payment_method'] ?? 'cash_on_delivery',
                'order_status' => 'pending',
            ]);

            foreach ($preparedItems as $prepared) {
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_variant_id' => $prepared['product_variant_id'],
                    'quantity' => $prepared['quantity'],
                    'unit_price' => $prepared['unit_price'],
                    'subtotal' => $prepared['subtotal'],
                ]);
            }

            $order->setAttribute('prepared_summary_items', $preparedItems);

            return $order;
        });

        $whatsappNumber = config('services.whatsapp.phone', '963900000000');
        $lines = [
            "طلب جديد رقم: #{$order->id}",
            "نوع الزبون: {$segmentLabel}",
            "عدد القطع: {$order->total_items}",
            "الإجمالي: {$order->total_price}",
        ];

        foreach ($order->getAttribute('prepared_summary_items') ?? [] as $row) {
            $lines[] = "- {$row['product_name']} × {$row['quantity']} (الإجمالي الفرعي: {$row['subtotal']})";
        }

        $whatsappUrl = 'https://wa.me/' . $whatsappNumber . '?text=' . urlencode(implode("\n", $lines));

        return redirect()->away($whatsappUrl);
    }
}