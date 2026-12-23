<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BusinessProfile extends Model
{
    // جدول business_profiles يحتوي created_at فقط
    public const UPDATED_AT = null;

    protected $table = 'business_profiles';

    protected $fillable = [
        'user_id',
        'business_type',
        'business_name',
        'license_document_url',
        'application',
        'approval_status',
        'approved_by',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'approved_at' => 'datetime',
            'application' => 'array', // تفاصيل طلب التطبيق وبيانات ملف الرخصة
            'created_at'  => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function isApproved(): bool
    {
        return $this->approval_status === 'approved';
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
            'merchant'   => 'تاجر',
            'pharmacist' => 'صيدلي',
            default      => 'حساب تجاري',
        };
    }
}
