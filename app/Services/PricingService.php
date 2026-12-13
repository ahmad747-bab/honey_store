<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class PricingService
{
    public function getVariantPrice(int $variantId, ?object $user = null, int $quantity = 1): float
    {
        $quantity = max(1, $quantity);

        $variant = DB::table('product_variants')
            ->where('id', $variantId)
            ->first();

        if (!$variant) {
            return 0.0;
        }

        $basePrice = (float) $variant->base_price;

        if (!$user) {
            return round($basePrice, 2);
        }

        $tierId = $user->tier_id ?? $this->resolveTierIdFromRole($user->role ?? null);

        if (!$tierId) {
            return round($basePrice, 2);
        }

        $tierPriceRow = DB::table('tier_prices')
            ->where('product_variant_id', $variantId)
            ->where('tier_id', $tierId)
            ->where('min_quantity', '<=', $quantity)
            ->orderByDesc('min_quantity')
            ->first();

        if ($tierPriceRow && $tierPriceRow->price !== null) {
            return round((float) $tierPriceRow->price, 2);
        }

        $tier = DB::table('customer_tiers')
            ->where('id', $tierId)
            ->first();

        if ($tier && isset($tier->discount_percentage) && (float) $tier->discount_percentage > 0) {
            $discount = ((float) $tier->discount_percentage / 100) * $basePrice;
            return round(max(0, $basePrice - $discount), 2);
        }

        return round($basePrice, 2);
    }

    private function resolveTierIdFromRole(?string $role): ?int
    {
        if (!$role) {
            return null;
        }

        $map = [
            'customer'   => ['retail', 'customer', 'عادي', 'تجزئة'],
            'merchant'   => ['merchant', 'wholesale', 'تاجر', 'جملة'],
            'pharmacist' => ['pharmacist', 'pharmacy', 'صيدلاني', 'صيدليات'],
        ];

        $candidates = $map[strtolower($role)] ?? [strtolower($role)];

        $tier = DB::table('customer_tiers')
            ->where(function ($query) use ($candidates) {
                foreach ($candidates as $name) {
                    $query->orWhereRaw('LOWER(name) = ?', [mb_strtolower($name)]);
                }
            })
            ->first();

        return $tier ? (int) $tier->id : null;
    }
}