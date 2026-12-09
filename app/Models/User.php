<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomerTier extends Model
{
    public $timestamps = false;

    protected $table = 'customer_tiers';

    protected $fillable = [
        'name',
        'description',
        'discount_percentage',
        'is_wholesale',
        'created_at',
    ];

    protected $casts = [
        'discount_percentage' => 'decimal:2',
        'is_wholesale' => 'boolean',
        'created_at' => 'datetime',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'tier_id');
    }

    public function tierPrices(): HasMany
    {
        return $this->hasMany(TierPrice::class, 'tier_id');
    }
}