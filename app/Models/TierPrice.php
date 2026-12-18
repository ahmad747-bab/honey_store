<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TierPrice extends Model
{
    // جدول tier_prices بدون أعمدة توقيت
    public $timestamps = false;

    protected $table = 'tier_prices';

    protected $fillable = [
        'product_variant_id',
        'tier_id',
        'price',
        'min_quantity',
    ];

    protected function casts(): array
    {
        return [
            'price'        => 'decimal:2',
            'min_quantity' => 'integer',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function tier(): BelongsTo
    {
        return $this->belongsTo(CustomerTier::class, 'tier_id');
    }
}
