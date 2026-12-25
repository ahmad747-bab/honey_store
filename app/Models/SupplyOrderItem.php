<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplyOrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['supply_order_id', 'product_variant_id', 'quantity', 'asked_price', 'answer', 'final_price', 'received_quantity', 'good_quantity', 'unit_cost'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'asked_price' => 'float', 'final_price' => 'float', 'received_quantity' => 'integer', 'good_quantity' => 'integer', 'unit_cost' => 'float'];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(SupplyOrder::class, 'supply_order_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /** سعر المرطبان المعتمد: بعد الجواب، أو المطلوب قبله */
    public function price(): float
    {
        return $this->final_price ?? $this->asked_price;
    }
}
