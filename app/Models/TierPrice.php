<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TierPrice extends Model
{
    protected $table = 'tier_prices';

    public $timestamps = false;

    protected $fillable = [
        'product_variant_id',
        'tier_id',
        'price',
        'min_quantity',
    ];

    protected $casts = [
        'price'        => 'decimal:2',
        'min_quantity' => 'integer',
    ];

    public function tier()
    {
        return $this->belongsTo(CustomerTier::class, 'tier_id');
    }

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }
}