<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Store\Contracts\AccountService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;

/** الحساب والعناوين بشكل تطبيق HoneyFlow */
class AppAccount
{
    public function __construct(private readonly AccountService $accounts)
    {
    }

    public function publicUser(User $user): array
    {
        $business = $this->accounts->businessStatus($user);
        $approval = $business['status'] ?? null;

        return [
            'id'                 => AppId::encode($user->id),
            'fullName'           => $user->full_name,
            'email'              => (string) $user->email,
            'phone'              => $this->phone($user),
            'city'               => (string) ($this->saved($user)['city'] ?? $this->accounts->addresses($user)[0]['cityAr'] ?? ''),
            'accountType'        => match ($business['type'] ?? null) {
                null         => ['courier' => 'delivery_agent', 'admin' => 'admin'][$user->role] ?? 'customer',
                'pharmacist' => 'pharmacist',
                default      => 'merchant',
            },
            'status'             => match (true) {
                ! $user->is_active                             => 'suspended',
                $business !== null && $approval !== 'approved' => 'pending_approval',
                default                                        => 'active',
            },
            'approvalStatus'     => $approval,
            // التحقق من البريد والهاتف يتم في الموقع، فلا نوقف المستخدم عنده في التطبيق
            'emailVerified'      => true,
            'phoneVerified'      => true,
            'professionalAccess' => $approval === 'approved',
            // سجّل كتاجر أو صيدلي وما بعت بياناته بعد: التطبيق يفتح له النموذج
            'businessFileNeeded' => (bool) ($business['unfinished'] ?? false),
            'createdAt'          => $user->created_at->toIso8601ZuluString(),
        ];
    }

    public function newSession(User $user): array
    {
        return [
            'accessToken' => $user->createToken('honeyflow-app')->plainTextToken,
            'tokenType'   => 'Bearer',
            'expiresAt'   => now()->addMinutes((int) config('sanctum.expiration'))->toIso8601ZuluString(),
        ];
    }

    public function data(User $user): array
    {
        $address = $this->addresses($user)[0] ?? null;

        return [
            'user'           => $this->publicUser($user),
            'address'        => $address ? implode(' - ', [$address['cityAr'], $address['area'], $address['street']]) : null,
            'preferences'    => $this->preferences($user),
            'appPreferences' => $this->saved($user)['appPreferences'] ?? [
                'locale' => app()->getLocale() === 'en' ? 'en' : 'ar', 'theme' => 'system',
                'automaticDirection' => true, 'layoutDirection' => app()->getLocale() === 'en' ? 'ltr' : 'rtl',
            ],
        ];
    }

    public function preferences(User $user): array
    {
        return $this->saved($user)['preferences'] ?? [
            'inAppNotifications' => true, 'emailNotifications' => false,
            'notificationCategories' => ['orders' => true, 'delivery' => true, 'account' => true, 'offers' => true],
        ];
    }

    /** تعديل الاسم والهاتف (في حساب الموقع نفسه) وإعدادات التطبيق */
    public function update(User $user, array $data): array
    {
        if (isset($data['fullName']) || isset($data['phone'])) {
            $phone = isset($data['phone']) ? $this->local($data['phone']) : (string) $user->phone;
            if (isset($data['phone']) && ! preg_match('/^09\d{8}$/', $phone)) {
                throw new AppError('INVALID_PHONE', 400, __('اكتب رقم سوري بصيغة 09XXXXXXXX.'));
            }
            if (isset($data['phone']) && $phone !== $this->local((string) $user->phone) && ! Hash::check((string) ($data['currentPassword'] ?? ''), $user->password)) {
                throw new AppError('INVALID_CURRENT_PASSWORD', 400, __('كلمة المرور الحالية غير صحيحة.'));
            }
            [$first, $last] = array_pad(preg_split('/\s+/u', trim($data['fullName'] ?? $user->full_name), 2), 2, '');
            $this->accounts->updateProfile($user, ['first_name' => mb_substr($first, 0, 100), 'last_name' => mb_substr($last, 0, 100), 'phone' => $phone]);
        }

        if (isset($data['city'])) {
            $this->rememberCity($user, $data['city']);
        }
        $settings = array_intersect_key($data, array_flip(['preferences', 'appPreferences']));
        if ($settings !== []) {
            Cache::forever("mobile-app-settings:{$user->id}", $settings + $this->saved($user));
        }

        return $this->data($user->refresh());
    }

    /** المدينة التي اختارها وقت إنشاء الحساب: تكون جاهزة في أول عنوان وفي نموذج التاجر والصيدلي */
    public function rememberCity(User $user, string $city): void
    {
        $name = config("store.cities.{$city}.ar") ?? collect(config('store.cities'))->first(fn ($c) => in_array($city, [$c['ar'], $c['en']], true))['ar'] ?? null;
        if ($name !== null) {
            Cache::forever("mobile-app-settings:{$user->id}", ['city' => $name] + $this->saved($user));
        }
    }

    private function saved(User $user): array
    {
        return Cache::get("mobile-app-settings:{$user->id}", []);
    }

    public function addresses(User $user): array
    {
        return array_map(fn ($a) => $this->addressView($user, $a), $this->accounts->addresses($user));
    }

    /** محافظة العنوان كما هي محفوظة (null لعنوان قديم بلا محافظة)، أو الافتراضي إذا لم يُحدد عنوان */
    public function cityOf(User $user, int $addressId): ?string
    {
        $all = collect($this->accounts->addresses($user));

        return ($all->firstWhere('id', $addressId) ?? $all->first())['cityCode'] ?? null;
    }

    public function addressView(User $user, array $a): array
    {
        return [
            'id'                => AppId::encode($a['id']),
            'countryCode'       => 'SY',
            'addressLabel'      => $a['label'],
            'recipientName'     => $a['recipientName'] ?: $user->full_name,
            'phone'             => $a['recipientPhone'] ? preg_replace('/^0/', '+963', $a['recipientPhone']) : $this->phone($user),
            'cityCode'          => $a['cityCode'] ?: 'damascus',
            'cityAr'            => $a['cityAr'],
            'cityEn'            => $a['cityEn'],
            'area'              => (string) $a['area'],
            'street'            => (string) $a['street'],
            'buildingApartment' => null,
            'instructions'      => null,
            'details'           => $a['details'],
            'latitude'          => $a['lat'] !== null ? (float) $a['lat'] : null,
            'longitude'         => $a['lng'] !== null ? (float) $a['lng'] : null,
            'isDefault'         => $a['isDefault'],
        ];
    }

    /** @param array $data حقول التطبيق بعد التحقق. عند التعديل: الحقول الناقصة تبقى كما هي */
    public function saveAddress(User $user, array $data, ?int $addressId = null): array
    {
        $old = null;
        if ($addressId !== null) {
            $old = collect($this->accounts->addresses($user))->firstWhere('id', $addressId) ?? throw new AppError('ADDRESS_NOT_FOUND', 404);
        }

        $attributes = [
            'label'          => $data['addressLabel'] ?? $old['label'] ?? __('عنوان توصيل'),
            'city_code'      => $data['cityCode'] ?? $old['cityCode'] ?? null,
            'area'           => $data['area'] ?? $old['area'] ?? null,
            'street_address' => $data['street'] ?? $old['street'] ?? null,
            'details'        => $this->details($data, $old),
            ...$this->recipient($user, $data, $old),
            'latitude'       => array_key_exists('latitude', $data) ? $data['latitude'] : ($old['lat'] ?? null),
            'longitude'      => array_key_exists('longitude', $data) ? $data['longitude'] : ($old['lng'] ?? null),
            'is_default'     => (bool) ($data['isDefault'] ?? false),
        ];

        if ($addressId !== null) {
            $this->accounts->updateAddress($user, $addressId, $attributes);
        } else {
            $this->accounts->addAddress($user, $attributes);
            $addressId = max(array_column($this->accounts->addresses($user), 'id'));
        }

        return collect($this->addresses($user))->firstWhere('id', AppId::encode($addressId));
    }

    /** المستلم يُحفظ فقط إذا كان غير صاحب الحساب، فيتصل المندوب بالشخص الصحيح */
    private function recipient(User $user, array $data, ?array $old): array
    {
        $name = array_key_exists('recipientName', $data) ? trim((string) $data['recipientName']) : (string) ($old['recipientName'] ?? '');
        $phone = array_key_exists('phone', $data) ? $this->local(trim((string) $data['phone'])) : (string) ($old['recipientPhone'] ?? '');

        return [
            'recipient_name'  => $name !== '' && $name !== $user->full_name ? $name : null,
            'recipient_phone' => $phone !== '' && $phone !== $this->local((string) $user->phone) ? mb_substr($phone, 0, 20) : null,
        ];
    }

    /** البناء والتعليمات ضمن "التفاصيل" عندنا، حتى يراها المتجر والمندوب */
    private function details(array $data, ?array $old): ?string
    {
        $parts = [array_key_exists('details', $data) ? $data['details'] : ($old['details'] ?? null), $data['buildingApartment'] ?? null, $data['instructions'] ?? null];

        return mb_substr(implode(' - ', array_unique(array_filter(array_map(fn ($p) => trim((string) $p), $parts)))), 0, 500) ?: null;
    }

    private function phone(User $user): string
    {
        return preg_replace('/^0/', '+963', $this->local((string) $user->phone));
    }

    /** ‎+9639… أو 009639… إلى 09… كما نخزّنه */
    public function local(string $phone): string
    {
        return preg_replace('/^(\+|00)?963/', '0', preg_replace('/[\s-]/', '', $phone));
    }
}
