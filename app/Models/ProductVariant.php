<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductVariant extends Model
{
    protected $table = 'product_variants';

    public $timestamps = false;

    protected $fillable = [
        'product_id',
        'weight_label',
        'label',
        'weight',
        'sku',
        'base_price',
        'price',
        'stock_quantity',
        'stock',
        'created_at',
    ];

    protected $casts = [
        'base_price'     => 'decimal:2',
        'price'          => 'decimal:2',
        'stock_quantity' => 'integer',
        'stock'          => 'integer',
        'created_at'     => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function tierPrices(): HasMany
    {
        return $this->hasMany(TierPrice::class, 'product_variant_id');
    }
}