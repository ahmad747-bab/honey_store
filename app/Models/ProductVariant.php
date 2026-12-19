<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductVariant extends Model
{
    // جدول product_variants يحتوي created_at فقط
    public const UPDATED_AT = null;

    protected $table = 'product_variants';

    protected $fillable = [
        'product_id',
        'weight_label',
        'weight_label_en',
        'weight_grams',
        'sku',
        'base_price',
        'stock_quantity',
        'image_url',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'base_price'     => 'decimal:2',
            'stock_quantity' => 'integer',
            'weight_grams'   => 'integer',
            'is_active'      => 'boolean',
        ];
    }

    /**
     * قابلة للطلب: مفعّلة ولها سعر وفي المخزون كمية.
     */
    public function isOrderable(): bool
    {
        return $this->is_active && (float) $this->base_price > 0 && $this->stock_quantity > 0;
    }

    /**
     * حالة العرض في الواجهة: available | out_of_stock | unavailable
     */
    public function availabilityStatus(): string
    {
        if (! $this->is_active || (float) $this->base_price <= 0) {
            return 'unavailable';
        }

        return $this->stock_quantity > 0 ? 'available' : 'out_of_stock';
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'product_variant_id');
    }

    public function tierPrices(): HasMany
    {
        return $this->hasMany(TierPrice::class, 'product_variant_id');
    }

    /**
     * سعر الوحدة لمستخدم معيّن وكمية معيّنة.
     *
     * - الزبون العادي أو الحساب التجاري غير المعتمد: السعر الأساسي.
     * - الحساب التجاري المعتمد: سعر شريحته من tier_prices (أعلى حد كمية ينطبق)،
     *   وإن لم يوجد سعر مخصص فخصم النسبة المعرّف في config/store.php مقرَّباً لأقرب 5 ليرات.
     */
    public function priceFor(?User $user, int $quantity): float
    {
        $basePrice = (float) $this->base_price;

        $profile = $user?->businessProfile;
        if (! $profile || ! $profile->isApproved()) {
            return $basePrice;
        }

        $tierPrice = $this->relationLoaded('tierPrices')
            ? $this->tierPrices
                ->where('tier_id', $user->tier_id)
                ->where('min_quantity', '<=', $quantity)
                ->sortByDesc('min_quantity')
                ->first()?->price
            : $this->tierPrices()
                ->where('tier_id', $user->tier_id)
                ->where('min_quantity', '<=', $quantity)
                ->orderByDesc('min_quantity')
                ->value('price');

        if ($tierPrice !== null) {
            return round((float) $tierPrice, 2);
        }

        $discount = (float) config('store.business_discounts.' . $profile->business_type, 0);
        if ($discount <= 0) {
            return $basePrice;
        }

        // يُقرَّب السعر التجاري لأقرب 5 ليرات (لا كسور مثل 297.5)، دون أن يتجاوز السعر الأساسي
        $step = 5;
        $price = round($basePrice * (1 - $discount) / $step) * $step;

        return (float) min($basePrice, max($step, $price));
    }
}
