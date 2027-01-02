<?php

namespace App\Http\Controllers;

use App\Models\Order;
use Illuminate\Http\Request;

class OrderTrackingController extends Controller
{
    public function show(Order $order)
    {
        $stages = [
            'pending'   => 'قيد الانتظار',
            'review'    => 'قيد المراجعة',
            'accepted'  => 'تم القبول والتجهيز',
            'shipping'  => 'قيد التوصيل',
            'delivered' => 'تم التسليم',
        ];

        return view('orders.track', [
            'order'  => $order,
            'stages' => $stages,
        ]);
    }

    public function update(Request $request, Order $order)
    {
        $validated = $request->validate([
            'tracking_status' => 'required|in:pending,review,accepted,shipping,delivered',
            'estimated_days'  => 'required|integer|min:1|max:30',
            'latitude'        => 'nullable|numeric|between:-90,90',
            'longitude'       => 'nullable|numeric|between:-180,180',
        ]);

        if ($validated['tracking_status'] === 'accepted' && !$order->accepted_at) {
            $validated['accepted_at'] = now();
        }

        if ($validated['tracking_status'] === 'shipping' && !$order->shipped_at) {
            $validated['shipped_at'] = now();
        }

        if ($validated['tracking_status'] === 'delivered' && !$order->delivered_at) {
            $validated['delivered_at'] = now();
        }

        $order->update($validated);

        return back()->with('success', 'تم تحديث حالة الطلب ومدة التوصيل بنجاح.');
    }
}