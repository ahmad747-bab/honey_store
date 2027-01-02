<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** سعر المرطبان الواحد من حجم معيّن عند مورد */
class SupplierPrice extends Model
{
    protected $fillable = ['supplier_id', 'product_variant_id', 'unit_price'];

    protected function casts(): array
    {
        return ['unit_price' => 'float'];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }
}
