<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    /**
     * عرض جميع عناوين المستخدم الحالي
     */
    public function index()
    {
        $userId = Auth::id();

        $addresses = DB::table('addresses')
            ->where('user_id', $userId)
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'status' => true,
            'data'   => $addresses,
        ]);
    }

    /**
     * إضافة عنوان جديد للمستخدم الحالي
     */
    public function store(Request $request)
    {
        $userId = Auth::id();

        $validated = $request->validate([
            'label'          => ['nullable', 'string', 'max:100'],
            'city'           => ['required', 'string', 'max:100'],
            'area'           => ['required', 'string', 'max:150'],
            'street_details' => ['required', 'string', 'max:500'],
            'phone'          => ['required', 'string', 'max:30'],
            'is_default'     => ['nullable', 'boolean'],
        ]);

        $makeDefault = (bool) ($validated['is_default'] ?? false);

        // إذا لم يكن للمستخدم أي عنوان سابق، اجعل هذا العنوان افتراضياً تلقائياً
        $hasAnyAddress = DB::table('addresses')->where('user_id', $userId)->exists();
        if (!$hasAnyAddress) {
            $makeDefault = true;
        }

        $addressId = DB::transaction(function () use ($userId, $validated, $makeDefault) {
            if ($makeDefault) {
                DB::table('addresses')
                    ->where('user_id', $userId)
                    ->update(['is_default' => false]);
            }

            return DB::table('addresses')->insertGetId([
                'user_id'        => $userId,
                'label'          => $validated['label'] ?? null,
                'city'           => $validated['city'],
                'area'           => $validated['area'],
                'street_details' => $validated['street_details'],
                'phone'          => $validated['phone'],
                'is_default'     => $makeDefault,
                'created_at'     => now(),
            ]);
        });

        $address = DB::table('addresses')->where('id', $addressId)->first();

        return response()->json([
            'status'  => true,
            'message' => 'تم إضافة العنوان بنجاح',
            'data'    => $address,
        ], 201);
    }

    /**
     * تعديل عنوان يخص المستخدم الحالي
     */
    public function update(Request $request, int $id)
    {
        $userId = Auth::id();

        $address = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if (!$address) {
            return response()->json([
                'status'  => false,
                'message' => 'العنوان غير موجود',
            ], 404);
        }

        $validated = $request->validate([
            'label'          => ['nullable', 'string', 'max:100'],
            'city'           => ['sometimes', 'required', 'string', 'max:100'],
            'area'           => ['sometimes', 'required', 'string', 'max:150'],
            'street_details' => ['sometimes', 'required', 'string', 'max:500'],
            'phone'          => ['sometimes', 'required', 'string', 'max:30'],
            'is_default'     => ['nullable', 'boolean'],
        ]);

        $makeDefault = array_key_exists('is_default', $validated)
            ? (bool) $validated['is_default']
            : (bool) $address->is_default;

        DB::transaction(function () use ($userId, $id, $validated, $makeDefault) {
            if ($makeDefault) {
                DB::table('addresses')
                    ->where('user_id', $userId)
                    ->update(['is_default' => false]);
            }
$updateData = [];
            foreach (['label', 'city', 'area', 'street_details', 'phone'] as $field) {
                if (array_key_exists($field, $validated)) {
                    $updateData[$field] = $validated[$field];
                }
            }
            $updateData['is_default'] = $makeDefault;

            DB::table('addresses')
                ->where('id', $id)
                ->where('user_id', $userId)
                ->update($updateData);
        });

        $updated = DB::table('addresses')->where('id', $id)->first();

        return response()->json([
            'status'  => true,
            'message' => 'تم تحديث العنوان بنجاح',
            'data'    => $updated,
        ]);
    }

    /**
     * تعيين عنوان كعنوان افتراضي
     */
    public function setDefault(int $id)
    {
        $userId = Auth::id();

        $address = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if (!$address) {
            return response()->json([
                'status'  => false,
                'message' => 'العنوان غير موجود',
            ], 404);
        }

        DB::transaction(function () use ($userId, $id) {
            DB::table('addresses')
                ->where('user_id', $userId)
                ->update(['is_default' => false]);

            DB::table('addresses')
                ->where('id', $id)
                ->where('user_id', $userId)
                ->update(['is_default' => true]);
        });

        return response()->json([
            'status'  => true,
            'message' => 'تم تعيين العنوان الافتراضي بنجاح',
        ]);
    }

    /**
     * حذف عنوان يخص المستخدم الحالي
     */
    public function destroy(int $id)
    {
        $userId = Auth::id();

        $address = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if (!$address) {
            return response()->json([
                'status'  => false,
                'message' => 'العنوان غير موجود',
            ], 404);
        }

        DB::transaction(function () use ($userId, $id, $address) {
            DB::table('addresses')
                ->where('id', $id)
                ->where('user_id', $userId)
                ->delete();

            // إذا كان العنوان المحذوف افتراضياً، اجعل أحدث عنوان متبقٍ افتراضياً
            if ($address->is_default) {
                $nextAddress = DB::table('addresses')
                    ->where('user_id', $userId)
                    ->orderByDesc('id')
                    ->first();

                if ($nextAddress) {
                    DB::table('addresses')
                        ->where('id', $nextAddress->id)
                        ->update(['is_default' => true]);
                }
            }
        });

        return response()->json([
            'status'  => true,
            'message' => 'تم حذف العنوان بنجاح',
        ]);
    }
}