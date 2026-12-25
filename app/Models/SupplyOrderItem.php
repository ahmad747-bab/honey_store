<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplyOrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['supply_order_id', 'product_variant_id', 'cartons', 'carton_size', 'asked_price', 'answer', 'final_price', 'received_cartons', 'good_pieces', 'unit_cost'];

    protected function casts(): array
    {
        return ['cartons' => 'integer', 'carton_size' => 'integer', 'asked_price' => 'float', 'final_price' => 'float', 'received_cartons' => 'integer', 'good_pieces' => 'integer', 'unit_cost' => 'float'];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(SupplyOrder::class, 'supply_order_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /** سعر الكرتونة المعتمد: بعد الجواب، أو المطلوب قبله */
    public function price(): float
    {
        return $this->final_price ?? $this->asked_price;
    }
}
