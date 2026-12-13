<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Delivery extends Model
{
    protected $table = 'deliveries';

    public $timestamps = false;

    protected $fillable = [
        'order_id',
        'courier_id',
        'assigned_by',
        'delivery_status',
        'assigned_at',
        'delivered_at',
        'delivery_notes',
    ];

    protected $casts = [
        'assigned_at'  => 'datetime',
        'delivered_at' => 'datetime',
    ];

    public function courier()
    {
        return $this->belongsTo(User::class, 'courier_id');
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }
}