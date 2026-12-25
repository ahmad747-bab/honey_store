<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** سعر كرتونة من حجم معيّن عند مورد */
class SupplierPrice extends Model
{
    protected $fillable = ['supplier_id', 'product_variant_id', 'carton_size', 'carton_price'];

    protected function casts(): array
    {
        return ['carton_size' => 'integer', 'carton_price' => 'float'];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function unitPrice(): float
    {
        return round($this->carton_price / $this->carton_size, 2);
    }
}
