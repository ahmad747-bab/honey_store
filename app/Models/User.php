<?php

namespace App\Models;

use App\Services\Notify\PageNotices;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Sanctum\PersonalAccessToken;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    // جدول users يحتوي created_at فقط بدون updated_at
    public const UPDATED_AT = null;

    protected $table = 'users';

    protected $fillable = [
        'tier_id',
        'first_name',
        'last_name',
        'email',
        'phone',
        'password',
        'role',
        'is_active',
    ];

    protected $hidden = [
        'password',
        'courier_token',
        'remember_token',
    ];

    protected static function booted(): void
    {
        // كل مندوب له رابط خاص ثابت، يتولّد وحده من أي مكان أُضيف منه (اللوحة أو store:courier)
        static::saving(function (User $user) {
            if ($user->role === 'courier' && (! $user->exists || array_key_exists('courier_token', $user->getAttributes()))) {
                $user->courier_token ??= Str::random(24);
            }
        });

        // كلمة السر تغيّرت من أي مكان (الموقع أو التطبيق أو اللوحة): كل جهاز آخر يخرج
        static::updating(function (User $user) {
            if ($user->isDirty('password')) {
                $user->setRememberToken(Str::random(60));
            }
        });
        static::updated(function (User $user) {
            if ($user->wasChanged('password')) {
                $user->signOutEverywhereElse();
            }
        });
    }

    /**
     * يخرج من التطبيق على كل الأجهزة ما عدا الذي غيّر كلمة السر منه، ويوقف إشعاراتها (الجهاز الباقي يجدد اشتراكه وحده).
     * جلسات الموقع يخرجها AuthenticateSession (bootstrap/app.php): يقارن كلمة السر المحفوظة في كل جلسة.
     */
    private function signOutEverywhereElse(): void
    {
        $here = $this->currentAccessToken();
        $this->tokens()->whereKeyNot($here instanceof PersonalAccessToken ? $here->getKey() : 0)->delete();
        AppDevice::where('user_id', $this->id)->delete();
        PageDevice::whereIn('owner', [PageNotices::CUSTOMER, PageNotices::ADMIN])->where('owner_id', $this->id)->delete();
    }

    protected function casts(): array
    {
        return [
            'password'   => 'hashed',
            'is_active'  => 'boolean',
            'email_verified_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function getFullNameAttribute(): string
    {
        return trim($this->first_name . ' ' . $this->last_name);
    }

    public function tier(): BelongsTo
    {
        return $this->belongsTo(CustomerTier::class, 'tier_id');
    }

    public function businessProfile(): HasOne
    {
        return $this->hasOne(BusinessProfile::class, 'user_id');
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class, 'user_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'user_id');
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isCourier(): bool
    {
        return $this->role === 'courier';
    }

    public function isMerchant(): bool
    {
        return $this->businessProfile?->business_type === 'merchant';
    }

    public function isPharmacist(): bool
    {
        return $this->businessProfile?->business_type === 'pharmacist';
    }

    public function customerTypeLabel(): string
    {
        if ($this->businessProfile) {
            return $this->businessProfile->typeLabel();
        }

        return 'زبون عادي';
    }
}
