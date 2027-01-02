<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    // جدول payments بدون أعمدة توقيت created_at/updated_at (فيه paid_at فقط)
    public $timestamps = false;

    protected $table = 'payments';

    protected $fillable = [
        'order_id',
        'payment_method',
        'amount',
        'status',
        'gateway_name',
        'transaction_ref',
        'collected_by',
        'settlement_id',
        'paid_at',
        'receipt_path',
        'sent_at',
        'not_found_at',
        'refunded_at',
    ];

    protected function casts(): array
    {
        return [
            'amount'  => 'decimal:2',
            'paid_at' => 'datetime',
            'sent_at' => 'datetime',
            'not_found_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    public function collector(): BelongsTo
    {
        return $this->belongsTo(User::class, 'collected_by');
    }
}
