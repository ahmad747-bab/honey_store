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
        'cost_price',
        'stock_quantity',
        'image_url',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'base_price'     => 'decimal:2',
            'cost_price'     => 'decimal:2',
            'stock_quantity' => 'integer',
            'weight_grams'   => 'integer',
            'is_active'      => 'boolean',
        ];
    }

    /** كلفة القطعة على المتجر. تقديرية (نسبة من السعر) إلى أن تصل أول بضاعة أو يكتبها الأدمن */
    public function cost(): float
    {
        return $this->costIsEstimated() ? round((float) $this->base_price * config('store.estimated_cost_ratio'), 2) : (float) $this->cost_price;
    }

    public function costIsEstimated(): bool
    {
        return $this->cost_price === null;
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
     * سعر الوحدة لمستخدم معيّن وكمية معيّنة = أفضل (أقل) سعر من:
     * - السعر الأساسي.
     * - السعر التجاري للحساب المعتمد: خصمه الخاص إن حدّده الأدمن (business_profiles.discount_percent)،
     *   وإلا سعر شريحته من tier_prices (أعلى حد كمية ينطبق)، وإلا نسبة نوعه في config/store.php.
     * - العرض الساري على المنتج كله أو على هذه العبوة.
     * لا تراكم: العرض والحسم التجاري لا يُجمعان، يُطبَّق الأفضل للزبون فقط.
     */
    public function priceFor(?User $user, int $quantity): float
    {
        return $this->pricing($user, $quantity)['price'];
    }

    /**
     * تفاصيل التسعير للعرض في الواجهة.
     *
     * @return array{price: float, basePrice: float, source: string, offer: ?Offer}
     *         source = base | business | offer
     */
    public function pricing(?User $user, int $quantity = 1): array
    {
        $basePrice = (float) $this->base_price;
        $result = ['price' => $basePrice, 'basePrice' => $basePrice, 'source' => 'base', 'offer' => null];

        $business = $this->businessPrice($user, $quantity);
        if ($business !== null && $business < $result['price']) {
            $result['price'] = $business;
            $result['source'] = 'business';
        }

        $offer = $this->bestOffer();
        if ($offer) {
            $offerPrice = $offer->priceFrom($basePrice);
            // عند التساوي يُعرض العرض (أوضح للزبون)
            if ($offerPrice <= $result['price'] && $offerPrice < $basePrice) {
                $result = ['price' => $offerPrice, 'basePrice' => $basePrice, 'source' => 'offer', 'offer' => $offer];
            }
        }

        return $result;
    }

    /** أفضل عرض ساري على هذه العبوة (على المنتج كله أو عليها تحديداً) */
    public function bestOffer(): ?Offer
    {
        $offers = $this->relationLoaded('product') && $this->product->relationLoaded('runningOffers')
            ? $this->product->runningOffers
            : Offer::running()->where('product_id', $this->product_id)->get();

        $basePrice = (float) $this->base_price;

        return $offers
            ->filter(fn (Offer $offer) => $offer->appliesTo($this) && $offer->isRunning())
            ->sortBy(fn (Offer $offer) => $offer->priceFrom($basePrice))
            ->first();
    }

    /** سعر العبوة لحساب تجاري معتمد، بلا العروض */
    public function tradePriceFor(User $user): float
    {
        return min((float) $this->base_price, $this->businessPrice($user, 1) ?? (float) $this->base_price);
    }

    /** السعر التجاري للحساب المعتمد (null لغيره) */
    private function businessPrice(?User $user, int $quantity): ?float
    {
        $profile = $user?->businessProfile;
        if (! $profile || ! $profile->isApproved()) {
            return null;
        }
        if ($profile->discount_percent !== null) {
            return self::percentOff((float) $this->base_price, $profile->discount_percent);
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

        return self::percentOff((float) $this->base_price, $profile->standardPercent());
    }

    /** السعر بعد خصم تجاري بهذه النسبة (null = بلا خصم) */
    private static function percentOff(float $basePrice, int $percent): ?float
    {
        return $percent > 0 ? self::roundPrice($basePrice, $basePrice * (100 - $percent) / 100) : null;
    }

    /**
     * تقريب السعر المخفَّض لأقرب 5 ليرات (لا كسور مثل 297.5)، دون أن يتجاوز السعر الأساسي
     * ودون أن ينزل تحت 5.
     */
    public static function roundPrice(float $basePrice, float $raw): float
    {
        $step = 5;

        return (float) min($basePrice, max($step, round($raw / $step) * $step));
    }
}
