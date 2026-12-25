<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** كاش سلّمه المندوب للمتجر */
class CourierSettlement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['courier_id', 'received_by', 'amount', 'orders_count'];

    protected function casts(): array
    {
        return ['amount' => 'float', 'orders_count' => 'integer'];
    }
}
