<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * عرض على منتج كامل (product_variant_id = null) أو على حجم واحد منه.
 */
class Offer extends Model
{
    public const PERCENT = 'percent';
    public const PRICE = 'price';

    protected $fillable = [
        'product_id',
        'product_variant_id',
        'discount_type',
        'discount_value',
        'title_ar',
        'title_en',
        'starts_at',
        'ends_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'float',
            'starts_at'      => 'datetime',
            'ends_at'        => 'datetime',
            'is_active'      => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /** العروض السارية الآن (مفعّلة، بدأت، ولم تنتهِ) */
    public function scopeRunning(Builder $query): Builder
    {
        return $query->where('is_active', true)
            ->where('starts_at', '<=', now())
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    public function appliesTo(ProductVariant $variant): bool
    {
        return $this->product_id === $variant->product_id
            && ($this->product_variant_id === null || $this->product_variant_id === $variant->id);
    }

    /** سعر العبوة بعد العرض (مقرّباً لأقرب 5 ليرات، ولا يتجاوز السعر الأساسي) */
    public function priceFrom(float $basePrice): float
    {
        $raw = $this->discount_type === self::PRICE
            ? $this->discount_value
            : $basePrice * (1 - $this->discount_value / 100);

        return ProductVariant::roundPrice($basePrice, $raw);
    }

    /** نسبة التوفير الفعلية لعبوة معيّنة (للعرض: "−20%") */
    public function percentOff(float $basePrice): int
    {
        return $basePrice > 0 ? (int) round(100 * (1 - $this->priceFrom($basePrice) / $basePrice)) : 0;
    }

    public function isRunning(): bool
    {
        return $this->is_active
            && $this->starts_at && $this->starts_at->lte(now())
            && ($this->ends_at === null || $this->ends_at->gt(now()));
    }
}
