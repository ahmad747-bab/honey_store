<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * مراحل الطلب صارت أربعة: قيد المراجعة، التجهيز، الطريق، التسليم. الطلبات المؤكدة تنتقل للتجهيز بوقت تأكيدها.
 * الطلب القديم الذي مرّ بالمرحلتين يبقى سجله كما هو.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::update("UPDATE order_status_events e SET status = 'preparing' WHERE status = 'confirmed'
                    AND NOT EXISTS (SELECT 1 FROM order_status_events p WHERE p.order_id = e.order_id AND p.status = 'preparing')");
        DB::update("UPDATE orders SET order_status = 'preparing' WHERE order_status = 'confirmed'");
    }

    public function down(): void
    {
        // لا رجوع: لا نعرف أي طلب كان «مؤكداً»
    }
};
