<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Address extends Model
{
    // عنوان محذوف وعليه طلبات: يختفي من عناوين الزبون ويبقى في سجل الطلبات
    use SoftDeletes;

    // جدول addresses بدون أعمدة توقيت
    public $timestamps = false;

    protected $table = 'addresses';

    protected $fillable = [
        'user_id',
        'label',
        'city',
        'city_code',
        'area',
        'street_address',
        'details',
        'recipient_name',
        'recipient_phone',
        'latitude',
        'longitude',
        'is_default',
    ];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'latitude'   => 'float',
            'longitude'  => 'float',
        ];
    }

    /** من يستلم عند الباب: الشخص المكتوب بالعنوان، وإلا صاحب الحساب */
    public function recipientName(?User $owner): string
    {
        return $this->recipient_name ?: (string) $owner?->full_name;
    }

    public function recipientPhone(?User $owner): string
    {
        return $this->recipient_phone ?: (string) $owner?->phone;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'address_id');
    }
}
