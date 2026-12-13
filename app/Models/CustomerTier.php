<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerTier extends Model
{
    protected $table = 'customer_tiers';

    public $timestamps = false;

    protected $fillable = [
        'name',
        'description',
        'discount_percentage',
        'is_wholesale',
        'created_at',
    ];

    protected $casts = [
        'discount_percentage' => 'decimal:2',
        'is_wholesale'        => 'boolean',
        'created_at'          => 'datetime',
    ];

    public function tierPrices()
    {
        return $this->hasMany(TierPrice::class, 'tier_id');
    }
}