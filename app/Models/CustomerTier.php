<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomerTier extends Model
{
    // جدول customer_tiers بدون أعمدة توقيت
    public $timestamps = false;

    protected $table = 'customer_tiers';

    protected $fillable = [
        'name_ar',
        'name_en',
        'slug',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'tier_id');
    }

    public function getNameAttribute(): string
    {
        return app()->getLocale() === 'en' ? $this->name_en : $this->name_ar;
    }
}
