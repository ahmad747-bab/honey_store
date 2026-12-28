<?php

namespace App\Services\Store\Database;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\User;
use App\Services\Store\Contracts\AuthService;
use App\Support\Arabic;
use App\Support\ThisComputer;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * الحسابات في قاعدة البيانات المحلية (users + business_profiles + customer_tiers).
 */
class DatabaseAuthService implements AuthService
{
    /** الحقل الذي يحمل الرقم الرسمي لكل نوع حساب */
    private const REFERENCE_FIELDS = ['pharmacist' => 'syndicate_id', 'merchant' => 'commercial_register', 'other_business' => 'other_reference_code'];

    public function verifyCredentials(string $login, string $password): ?User
    {
        $users = str_contains($login, '@') ? collect([$this->findByEmail($login)])->filter() : $this->findByPhone($login);

        return $users->first(fn (User $user) => Hash::check($password, $user->password));
    }

    public function register(array $data): User
    {
        if ($this->findByEmail($data['email'])) {
            throw ValidationException::withMessages(['email' => __('هذا البريد الإلكتروني مسجل مسبقاً.')]);
        }

        $isBusiness = ($data['account_category'] ?? 'customer') === 'business';
        $businessRole = $isBusiness ? $data['business_role'] : null;

        // slug الشريحة في customer_tiers (القيم الفعلية: retail | pharmacist | merchant)
        $tierSlugs = match ($businessRole) {
            'pharmacist'     => ['pharmacist', 'retail'],
            'merchant'       => ['merchant', 'retail'],
            'other_business' => ['merchant', 'retail'],
            default          => ['retail'],
        };

        $tier = null;
        foreach ($tierSlugs as $slug) {
            if ($tier = CustomerTier::where('slug', $slug)->first()) {
                break;
            }
        }
        // users.tier_id إلزامي، فنرجع لأول شريحة إن لم نجد المطلوبة
        $tier ??= CustomerTier::orderBy('id')->firstOrFail();

        return DB::transaction(function () use ($data, $isBusiness, $businessRole, $tier) {
            $user = User::create([
                'tier_id'    => $tier->id,
                'first_name' => $data['first_name'],
                'last_name'  => $data['last_name'],
                'email'      => $data['email'],
                'phone'      => $data['phone'],
                'password'   => $data['password'],            // يُشفَّر تلقائياً (cast: hashed)
                'role'       => $isBusiness ? 'business_customer' : 'retail_customer', // قيد users_role_check
                'is_active'  => true,
            ]);

            if ($isBusiness) {
                BusinessProfile::create([
                    'user_id'              => $user->id,
                    'business_type'        => $businessRole,
                    'business_name'        => $data['business_name'],
                    'reference_number'     => $data[self::REFERENCE_FIELDS[$businessRole]] ?? null,
                    'activity'             => $businessRole === 'other_business' ? ($data['other_activity'] ?? null) : null,
                    'license_document_url' => null,
                    'approval_status'      => 'pending',
                ]);
            }

            return $user;
        });
    }

    public function canResetPassword(string $email): bool
    {
        return $this->resettable($email) !== null;
    }

    public function resetPassword(string $email, string $newPassword): bool
    {
        $user = $this->resettable($email);
        if (! $user) {
            return false;
        }

        $user->forceFill([
            'password'          => $newPassword,   // ويخرج من كل الأجهزة (User::booted)
            // استلام الرمز على البريد يثبت ملكيته
            'email_verified_at' => $user->email_verified_at ?? now(),
        ])->save();

        return true;
    }

    /** حساب الأدمن يفتح كل شيء، فكلمة سره تُستعاد من كمبيوتر المتجر نفسه فقط */
    private function resettable(string $email): ?User
    {
        $user = $this->findByEmail($email);

        return $user?->is_active && (! $user->isAdmin() || ThisComputer::opened()) ? $user : null;
    }

    public function markEmailVerified(User $user): void
    {
        $user->forceFill(['email_verified_at' => now()])->save();
    }

    /** 09xxxxxxxx أو +963… أو 00963…، بفراغات أو بلاها. الرقم ممكن يكون لأكثر من حساب: كلمة المرور تحسم، والأقدم أولاً، فلا يوقف أحد دخول صاحب الرقم بحسابات جديدة عليه */
    private function findByPhone(string $phone): Collection
    {
        if (! preg_match('/^(?:00963|963)?0?(9\d{8})$/', preg_replace('/\D/', '', Arabic::digits($phone)), $m)) {
            return collect();
        }

        return User::whereRaw("RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 9) = ?", [$m[1]])->orderByDesc('is_active')->orderBy('id')->limit(5)->get();
    }

    private function findByEmail(string $email): ?User
    {
        return User::whereRaw('lower(email) = ?', [Str::lower(trim($email))])->first();
    }
}
