<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Services\PricingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class CheckoutController extends Controller
{
    public function store(Request $request, PricingService $pricingService)
    {
        $validated = $request->validate([
            'customer_name'  => 'required|string|max:255',
            'phone'          => 'required|string|max:30',
            'city'           => 'required|string|max:100',
            'area'           => 'nullable|string|max:100',
            'street_details' => 'required|string|max:500',
            'payment_method' => 'required|in:sham_cash,cod',
            'items'          => 'required|array|min:1',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id',
            'items.*.quantity'   => 'required|integer|min:1',
        ]);

        $user = Auth::user();

        return DB::transaction(function () use ($validated, $user, $pricingService) {
            // 1. حفظ أو اختيار العنوان في جدول addresses
            $address = Address::create([
                'user_id'        => $user?->id,
                'label'          => $validated['customer_name'],
                'city'           => $validated['city'],
                'area'           => $validated['area'] ?? '',
                'street_details' => $validated['street_details'],
                'phone'          => $validated['phone'],
                'is_default'     => false,
                'created_at'     => now(),
            ]);

            // 2. حساب الأسعار من السيرفر عبر PricingService
            $totalItems = 0;
            $totalPrice = 0;
            $preparedItems = [];
            $linesText = "";

            foreach ($validated['items'] as $item) {
                $variant = ProductVariant::findOrFail($item['variant_id']);
                $qty = (int) $item['quantity'];

                // حساب سعر الوحدة حسب شريحة الزبون والكمية
                $unitPrice = $pricingService->getVariantPrice($variant->id, auth()->user(), $qty);
                $subtotal = $unitPrice * $qty;

                $totalItems += $qty;
                $totalPrice += $subtotal;

                $preparedItems[] = [
                    'product_variant_id' => $variant->id,
                    'quantity'           => $qty,
                    'unit_price'         => $unitPrice,
                    'subtotal'           => $subtotal,
                ];

                $linesText .= "- {$variant->weight_label} (الكمية: {$qty}) × {$unitPrice} = {$subtotal}\n";
            }

            // 3. إنشاء الطلب في جدول orders
            $order = Order::create([
                'user_id'        => $user?->id,
                'address_id'     => $address->id,
                'total_items'    => $totalItems,
                'total_price'    => $totalPrice,
                'payment_method' => $validated['payment_method'],
                'order_status'   => 'pending',
                'created_at'     => now(),
            ]);

            // 4. حفظ عناصر الطلب في order_items
            foreach ($preparedItems as $pItem) {
                $pItem['order_id'] = $order->id;
                OrderItem::create($pItem);
            }

            // 5. تجهيز نص رسالة واتساب مع بيانات شام كاش أو الدفع عند الاستلام
            $paymentLabel = $validated['payment_method'] === 'sham_cash'
                ? "شام كاش (حساب التحويل: " . env('SHAM_CASH_ACCOUNT') . ")"
                : "الدفع عند الاستلام";

            $message  = "طلب جديد رقم *#{$order->id}*\n";
            $message .= "الاسم: {$validated['customer_name']}\n";
            $message .= "الهاتف: {$validated['phone']}\n";
            $message .= "العنوان: {$validated['city']} - {$validated['area']} - {$validated['street_details']}\n";
            $message .= "طريقة الدفع: {$paymentLabel}\n\n";
            $message .= "*الأصناف المطلوبة:*\n{$linesText}\n";
            $message .= "*المجموع الكلي:* {$totalPrice}";

            $whatsappPhone = env('COMPANY_WHATSAPP');
            $whatsappUrl = "https://wa.me/{$whatsappPhone}?text=" . urlencode($message);

            return response()->json([
                'status'       => 'success',
                'order_id'     => $order->id,
                'total_price'  => $totalPrice,
                'whatsapp_url' => $whatsappUrl,
            ]);
        });
    }
}