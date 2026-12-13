<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class DeliveryController extends Controller
{
    public function index(Request $request)
    {
        $query = DB::table('deliveries')->orderByDesc('id');

        if ($request->filled('order_id')) {
            $query->where('order_id', (int) $request->input('order_id'));
        }

        if ($request->filled('courier_id')) {
            $query->where('courier_id', (int) $request->input('courier_id'));
        }

        if ($request->filled('delivery_status')) {
            $query->where('delivery_status', $request->input('delivery_status'));
        }

        return response()->json([
            'status' => true,
            'data'   => $query->get(),
        ]);
    }

    public function show(int $id)
    {
        $delivery = DB::table('deliveries')
            ->where('id', $id)
            ->orWhere('order_id', $id)
            ->first();

        if (!$delivery) {
            return response()->json([
                'status'  => false,
                'message' => 'سجل التوصيل غير موجود',
            ], 404);
        }

        return response()->json([
            'status' => true,
            'data'   => $delivery,
        ]);
    }

    public function assign(Request $request)
    {
        $validated = $request->validate([
            'order_id'        => ['required', 'integer', 'exists:orders,id'],
            'courier_id'      => ['nullable', 'integer', 'exists:users,id'],
            'delivery_status' => ['nullable', 'string', 'max:50'],
            'delivery_notes'  => ['nullable', 'string', 'max:1000'],
        ]);

        $actorId = Auth::id();
        $courierId = $validated['courier_id'] ?? null;
        $status = $validated['delivery_status'] ?? ($courierId ? 'assigned' : 'pending');
        $now = now();

        $deliveryId = DB::transaction(function () use ($validated, $actorId, $courierId, $status, $now) {
            $existing = DB::table('deliveries')
                ->where('order_id', $validated['order_id'])
                ->first();

            if ($existing) {
                DB::table('deliveries')
                    ->where('id', $existing->id)
                    ->update([
                        'courier_id'      => $courierId ?? $existing->courier_id,
                        'assigned_by'     => $actorId ?? $existing->assigned_by,
                        'delivery_status' => $status,
                        'assigned_at'     => $courierId ? $now : $existing->assigned_at,
                        'delivered_at'    => $status === 'delivered' ? $now : $existing->delivered_at,
                        'delivery_notes'  => array_key_exists('delivery_notes', $validated)
                            ? $validated['delivery_notes']
                            : $existing->delivery_notes,
                    ]);

                return (int) $existing->id;
            }

            return (int) DB::table('deliveries')->insertGetId([
                'order_id'        => $validated['order_id'],
                'courier_id'      => $courierId,
                'assigned_by'     => $actorId,
                'delivery_status' => $status,
                'assigned_at'     => $courierId ? $now : null,
                'delivered_at'    => $status === 'delivered' ? $now : null,
                'delivery_notes'  => $validated['delivery_notes'] ?? null,
            ]);
        });

        $delivery = DB::table('deliveries')->where('id', $deliveryId)->first();

        return response()->json([
            'status'  => true,
            'message' => 'تم حفظ بيانات التوصيل بنجاح',
            'data'    => $delivery,
        ], 201);
    }

    public function updateStatus(Request $request, int $id)
    {
        $delivery = DB::table('deliveries')->where('id', $id)->first();

        if (!$delivery) {
            return response()->json([
                'status'  => false,
                'message' => 'سجل التوصيل غير موجود',
            ], 404);
        }

        $validated = $request->validate([
            'courier_id'      => ['nullable', 'integer', 'exists:users,id'],
            'delivery_status' => ['required', 'string', 'max:50'],
            'delivery_notes'  => ['nullable', 'string', 'max:1000'],
        ]);

        $now = now();
        $newStatus = $validated['delivery_status'];
        $newCourierId = array_key_exists('courier_id', $validated)
            ? $validated['courier_id']
            : $delivery->courier_id;

        $updateData = [
            'courier_id'      => $newCourierId,
            'delivery_status' => $newStatus,
        ];

        if (array_key_exists('delivery_notes', $validated)) {
            $updateData['delivery_notes'] = $validated['delivery_notes'];
        }

        if ($newCourierId && !$delivery->assigned_at) {
            $updateData['assigned_at'] = $now;
            $updateData['assigned_by'] = Auth::id() ?? $delivery->assigned_by;
        }

        if ($newStatus === 'delivered') {
            $updateData['delivered_at'] = $delivery->delivered_at ?? $now;
        }

        DB::table('deliveries')
            ->where('id', $id)
            ->update($updateData);

        $updated = DB::table('deliveries')->where('id', $id)->first();

        return response()->json([
            'status'  => true,
            'message' => 'تم تحديث حالة التوصيل بنجاح',
            'data'    => $updated,
        ]);
    }
}