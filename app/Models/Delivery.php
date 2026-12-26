<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Delivery extends Model
{
    // جدول deliveries بدون أعمدة توقيت created_at/updated_at
    public $timestamps = false;

    protected $table = 'deliveries';

    protected $fillable = [
        'order_id',
        'courier_id',
        'assigned_by',
        'delivery_status',
        'assigned_at',
        'delivered_at',
        'delivery_notes',
        'failed_at',
        'failed_reason',
        'failed_note',
    ];

    /** رابط التتبّع الذي يصل الزبون بواتساب */
    protected static function booted(): void
    {
        static::creating(fn (Delivery $delivery) => $delivery->track_token ??= Str::random(24));
    }

    protected function casts(): array
    {
        return [
            'assigned_at'  => 'datetime',
            'delivered_at' => 'datetime',
            'failed_at'    => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    public function courier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'courier_id');
    }
}
