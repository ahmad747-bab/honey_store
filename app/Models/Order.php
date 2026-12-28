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
        'delivery_fee',
        'payment_method',
        'order_status',
        'address_copy',
    ];

    /** عنوان التوصيل كما هو لحظة الطلب */
    protected static function booted(): void
    {
        static::creating(fn (Order $order) => $order->address_copy ??= Address::withTrashed()->find($order->address_id)?->only(Address::COPIED));
    }

    protected function casts(): array
    {
        return [
            'address_copy' => 'array',
            'total_items' => 'integer',
            'total_price' => 'decimal:2',
            'discount_amount' => 'float',
            'delivery_fee' => 'float',   // داخلة في total_price. null: المتجر يخبر الزبون بها
            'created_at'  => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** العنوان المحفوظ بحساب الزبون الآن. لعرض الطلب نقرأ $order->address: النسخة التي حفظها الطلب */
    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id')->withTrashed();
    }

    /** لا يتغيّر إذا عدّل الزبون عنوانه أو حذفه بعد بدء التجهيز (Address::booted) */
    public function getAddressAttribute(): ?Address
    {
        return $this->address_copy === null ? $this->getRelationValue('address')
            : (new Address)->forceFill(['id' => $this->address_id, 'user_id' => $this->user_id] + $this->address_copy);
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
