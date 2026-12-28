<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    // جدول order_items بدون أعمدة توقيت
    public $timestamps = false;

    protected $table = 'order_items';

    protected $fillable = [
        'order_id',
        'product_variant_id',
        'name_ar',
        'name_en',
        'size_ar',
        'size_en',
        'quantity',
        'unit_price',
        'subtotal',
        'unit_cost',
        'cost_estimated',
        'offer_id',
    ];

    /** اسم المنتج وحجمه لحظة الشراء: يبقيان على الطلب ولو تغيّر اسم المنتج بعدها */
    public static function names(ProductVariant $variant): array
    {
        return ['name_ar' => $variant->product->name_ar, 'name_en' => $variant->product->name_en, 'size_ar' => $variant->weight_label, 'size_en' => $variant->weight_label_en];
    }

    protected function casts(): array
    {
        return [
            'quantity'   => 'integer',
            'unit_price' => 'decimal:2',
            'subtotal'   => 'decimal:2',
            'unit_cost'  => 'decimal:2',
            'cost_estimated' => 'boolean',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }
}
