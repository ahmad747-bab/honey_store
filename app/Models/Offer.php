<?php

namespace App\Models;

use App\Services\Store\SecretOffers;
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

    /** العرض السرّي قوي وقصير: لا يتجاوز هذه المدة مهما كانت طريقة إضافته */
    public const SECRET_MAX_HOURS = 5;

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
        'is_secret',
    ];

    protected static function booted(): void
    {
        static::saving(function (Offer $offer) {
            if (! $offer->is_secret) {
                return;
            }
            $offer->starts_at ??= now();
            $limit = $offer->starts_at->copy()->addHours(self::SECRET_MAX_HOURS);
            if ($offer->ends_at === null || $offer->ends_at->gt($limit)) {
                $offer->ends_at = $limit;
            }
        });
    }

    protected function casts(): array
    {
        return [
            'discount_value' => 'float',
            'starts_at'      => 'datetime',
            'ends_at'        => 'datetime',
            'is_active'      => 'boolean',
            'is_secret'      => 'boolean',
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

    /** العروض السارية الآن (مفعّلة، بدأت، ولم تنتهِ). السرّي منها فقط لمن كشفه */
    public function scopeRunning(Builder $query): Builder
    {
        $secrets = app(SecretOffers::class);

        return $query->where('is_active', true)
            ->when(! $secrets->showsAll(), fn ($q) => $q->where(fn ($w) => $w->where('is_secret', false)->orWhereIn('id', $secrets->revealedIds())))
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

    /** نوع العرض كما يظهر للأدمن: royal | season | timed | permanent */
    public function kind(): string
    {
        return match (true) {
            $this->is_secret          => 'royal',
            $this->title_ar !== null  => 'season',
            $this->ends_at !== null   => 'timed',
            default                   => 'permanent',
        };
    }

    public function isRunning(): bool
    {
        return $this->is_active
            && $this->starts_at && $this->starts_at->lte(now())
            && ($this->ends_at === null || $this->ends_at->gt(now()));
    }
}
