<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BusinessProfile extends Model
{
    protected $table = 'business_profiles';

    protected $fillable = [
        'user_id',
        'business_type',
        'business_name',
        'tax_number',
        'phone',
        'is_verified',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function isMerchant(): bool
    {
        return $this->business_type === 'merchant';
    }

    public function isPharmacist(): bool
    {
        return $this->business_type === 'pharmacist';
    }

    public function typeLabel(): string
    {
        return match ($this->business_type) {
            'merchant' => 'تاجر',
            'pharmacist' => 'صيدلي',
            default => 'حساب تجاري',
        };
    }
}