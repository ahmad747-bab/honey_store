<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    // جدول orders يحتوي created_at فقط
    public const UPDATED_AT = null;

    protected $table = 'orders';

    protected $fillable = [
        'user_id',
        'address_id',
        'quote_id',
        'total_items',
        'total_price',
        'discount_amount',
        'payment_method',
        'order_status',
    ];

    protected function casts(): array
    {
        return [
            'total_items' => 'integer',
            'total_price' => 'decimal:2',
            'discount_amount' => 'float',
            'created_at'  => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id')->withTrashed();
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'order_id');
    }

    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class, 'order_id');
    }

    /** سجل تغيّر حالة الطلب (للخط الزمني في طلباتي) */
    public function events(): HasMany
    {
        return $this->hasMany(OrderStatusEvent::class, 'order_id')->orderBy('created_at')->orderBy('id');
    }

    public function delivery(): HasOne
    {
        return $this->hasOne(Delivery::class, 'order_id');
    }
}
