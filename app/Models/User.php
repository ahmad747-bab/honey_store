<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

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

    /** كل مندوب له رابط خاص ثابت، يتولّد وحده من أي مكان أُضيف منه (اللوحة أو store:courier) */
    protected static function booted(): void
    {
        static::saving(function (User $user) {
            if ($user->role === 'courier' && (! $user->exists || array_key_exists('courier_token', $user->getAttributes()))) {
                $user->courier_token ??= Str::random(24);
            }
        });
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
