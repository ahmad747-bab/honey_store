<?php

namespace App\Services\Store\Database;

use App\Models\Address;
use App\Models\User;
use App\Services\Store\Contracts\AccountService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * بيانات "حسابي" من قاعدة البيانات المحلية (users + business_profiles + addresses).
 */
class DatabaseAccountService implements AccountService
{
    public function summary(User $user): array
    {
        $user->loadMissing('businessProfile');
        $profile = $user->businessProfile;

        return [
            'firstName'      => (string) $user->first_name,
            'lastName'       => (string) $user->last_name,
            'fullName'       => $user->full_name,
            'email'          => (string) $user->email,
            'phone'          => (string) $user->phone,
            'memberSince'    => optional($user->created_at)->format('Y/m/d'),
            'businessType'   => $profile?->business_type,
            'businessName'   => $profile?->business_name,
            'approvalStatus' => $profile?->approval_status,
            'ordersCount'    => $user->orders()->count(),
            'addressesCount' => $user->addresses()->count(),
        ];
    }

    public function updateProfile(User $user, array $data): void
    {
        $user->update([
            'first_name' => $data['first_name'],
            'last_name'  => $data['last_name'],
            'phone'      => $data['phone'],
        ]);
    }

    public function changePassword(User $user, string $current, string $new): bool
    {
        if (! Hash::check($current, $user->password)) {
            return false;
        }

        $user->forceFill(['password' => $new])->save();

        return true;
    }

    public function addresses(User $user): array
    {
        return $user->addresses()
            ->withCount('orders')
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->get()
            ->map(fn (Address $a) => [
                'id'          => $a->id,
                'label'       => $a->label,
                'city'        => $a->city,
                'street'      => $a->street_address,
                'isDefault'   => (bool) $a->is_default,
                'ordersCount' => (int) $a->orders_count,
            ])
            ->all();
    }

    public function addAddress(User $user, array $data): void
    {
        DB::transaction(function () use ($user, $data) {
            $makeDefault = $data['is_default'] || ! $user->addresses()->exists();
            if ($makeDefault) {
                $user->addresses()->update(['is_default' => false]);
            }
            $user->addresses()->create([
                'label'          => $data['label'],
                'city'           => $data['city'],
                'street_address' => $data['street_address'],
                'is_default'     => $makeDefault,
            ]);
        });
    }

    public function updateAddress(User $user, int $addressId, array $data): bool
    {
        $address = $user->addresses()->find($addressId);
        if (! $address) {
            return false;
        }

        DB::transaction(function () use ($user, $address, $data) {
            if ($data['is_default'] && ! $address->is_default) {
                $user->addresses()->update(['is_default' => false]);
            }
            $address->update([
                'label'          => $data['label'],
                'city'           => $data['city'],
                'street_address' => $data['street_address'],
                'is_default'     => $data['is_default'] || $address->is_default,
            ]);
        });

        return true;
    }

    public function setDefaultAddress(User $user, int $addressId): bool
    {
        $address = $user->addresses()->find($addressId);
        if (! $address) {
            return false;
        }

        DB::transaction(function () use ($user, $address) {
            $user->addresses()->update(['is_default' => false]);
            $address->update(['is_default' => true]);
        });

        return true;
    }

    public function deleteAddress(User $user, int $addressId): string
    {
        $address = $user->addresses()->find($addressId);
        if (! $address) {
            return self::NOT_FOUND;
        }

        // orders.address_id إلزامي: لا يُحذف عنوان مرتبط بطلبات سابقة حتى يبقى سجل الطلبات صحيحاً
        if ($address->orders()->exists()) {
            return self::IN_USE;
        }

        DB::transaction(function () use ($user, $address) {
            $wasDefault = $address->is_default;
            $address->delete();
            if ($wasDefault) {
                $user->addresses()->orderBy('id')->first()?->update(['is_default' => true]);
            }
        });

        return self::DELETED;
    }
}
