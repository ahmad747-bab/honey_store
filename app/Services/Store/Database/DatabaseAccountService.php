<?php

namespace App\Services\Store\Database;

use App\Models\Address;
use App\Models\BusinessProfile;
use App\Models\User;
use App\Services\Store\Contracts\AccountService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * بيانات "حسابي" من قاعدة البيانات المحلية (users + business_profiles + addresses).
 */
class DatabaseAccountService implements AccountService
{
    use NormalizesAddresses;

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
            'business'       => $profile ? [
                'referenceNumber' => $profile->reference_number, 'hasLicense' => $profile->license_document_url !== null,
                'needsReply' => $profile->needsReply(), 'note' => $profile->review_note, 'unfinished' => $profile->isUnfinished(),
            ] : null,
            'ordersCount'    => $user->orders()->count(),
            'addressesCount' => $user->addresses()->count(),
        ];
    }

    public function businessStatus(User $user): ?array
    {
        $user->loadMissing('businessProfile');
        $profile = $user->businessProfile;

        if (! $profile) {
            return null;
        }

        return [
            'type'            => (string) $profile->business_type,
            'name'            => $profile->business_name,
            'status'          => (string) ($profile->approval_status ?: 'pending'),
            'discountPercent' => (int) round(100 * (float) config('store.business_discounts.' . $profile->business_type, 0)),
            'needsReply'      => $profile->needsReply(),
            'unfinished'      => $profile->isUnfinished(),
            'note'            => $profile->review_note,
        ];
    }

    public function completeBusinessFile(User $user, array $data, ?UploadedFile $license): bool
    {
        return DB::transaction(function () use ($user, $data, $license) {
            $profile = BusinessProfile::where('user_id', $user->id)->lockForUpdate()->first();
            if (! $profile || $profile->isApproved()) {
                return false;
            }
            $profile->backToReview()->fill(['reference_number' => trim($data['reference_number'])]);
            if ($profile->isUnfinished()) {
                $profile->business_name = trim((string) ($data['business_name'] ?? ''));
            }
            if ($license) {
                $profile->attachLicense($license);
            }
            $profile->logReview('reply', trim((string) ($data['message'] ?? '')) ?: null, $user)->save();
            $user->unsetRelation('businessProfile');

            return true;
        });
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
            ->map(fn (Address $a) => $this->addressView($a) + ['ordersCount' => (int) $a->orders_count])
            ->all();
    }

    public function addAddress(User $user, array $data): void
    {
        DB::transaction(function () use ($user, $data) {
            $makeDefault = $data['is_default'] || ! $user->addresses()->exists();
            if ($makeDefault) {
                $user->addresses()->update(['is_default' => false]);
            }
            $user->addresses()->create($this->addressAttributes($data) + [
                'label'      => $data['label'],
                'is_default' => $makeDefault,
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
            $address->update($this->addressAttributes($data) + [
                'label'      => $data['label'],
                'is_default' => $data['is_default'] || $address->is_default,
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

        DB::transaction(function () use ($user, $address) {
            $wasDefault = $address->is_default;
            // عليه طلبات سابقة: يُخفى فقط، ويبقى عنوان الطلب في سجله
            $address->orders()->exists() ? $address->fill(['is_default' => false])->delete() : $address->forceDelete();
            if ($wasDefault) {
                $user->addresses()->orderBy('id')->first()?->update(['is_default' => true]);
            }
        });

        return self::DELETED;
    }
}
