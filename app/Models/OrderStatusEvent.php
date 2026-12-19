<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * حدث في حياة الطلب (استلام، تأكيد، تجهيز، خروج للتوصيل، توصيل، إلغاء) مع وقته.
 */
class OrderStatusEvent extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'order_status_events';

    protected $fillable = ['order_id', 'status', 'note'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }
}
