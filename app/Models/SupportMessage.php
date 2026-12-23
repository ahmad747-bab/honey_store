<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** رسالة من صفحة "تواصل معنا" في التطبيق (تُقرأ من لوحة الإدارة لاحقاً) */
class SupportMessage extends Model
{
    protected $table = 'support_messages';

    protected $fillable = ['user_id', 'reference', 'idempotency_key', 'full_name', 'email', 'inquiry_type', 'order_reference', 'subject', 'message', 'status'];
}
