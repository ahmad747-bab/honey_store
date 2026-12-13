<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductVariant extends Model
{
    protected $table = 'product_variants';

    public $timestamps = false;

    protected $fillable = [
        'product_id',
        'weight_label',
        'sku',
        'base_price',
        'stock_quantity',
        'created_at',
    ];

    protected $casts = [
        'base_price'     => 'decimal:2',
        'stock_quantity' => 'integer',
        'created_at'     => 'datetime',
    ];

    public function tierPrices()
    {
        return $this->hasMany(TierPrice::class, 'product_variant_id');
    }
}