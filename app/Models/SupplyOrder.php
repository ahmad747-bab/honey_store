<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** طلب توريد من مورد: sent ← answered ← received، أو cancelled */
class SupplyOrder extends Model
{
    public const OPEN = ['sent', 'answered'];

    protected $fillable = ['supplier_id', 'created_by', 'status', 'shipping_cost', 'notes', 'answered_at', 'received_at'];

    protected function casts(): array
    {
        return ['shipping_cost' => 'float', 'answered_at' => 'datetime', 'received_at' => 'datetime'];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(SupplyOrderItem::class)->orderBy('id');
    }
}
