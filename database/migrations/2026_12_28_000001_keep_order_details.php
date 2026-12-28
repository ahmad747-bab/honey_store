<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * الطلب يحفظ عنوانه وأسماء منتجاته كما كانت وقت الشراء، فلا تتغيّر فاتورة قديمة إذا عدّل الزبون عنوانه أو غيّر المتجر اسم منتج.
 * و refunded_at: متى رجع للزبون مبلغ طلب ملغى.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->jsonb('address_copy')->nullable());
        Schema::table('order_items', function (Blueprint $table) {
            foreach (['name_ar' => 150, 'name_en' => 150, 'size_ar' => 50, 'size_en' => 50] as $column => $length) {
                $table->string($column, $length)->nullable();
            }
        });
        Schema::table('payments', fn (Blueprint $table) => $table->timestamp('refunded_at')->nullable());

        // الطلبات الموجودة: أقرب ما نعرفه هو العنوان والاسم الحاليان
        DB::statement(<<<'SQL'
            UPDATE orders SET address_copy = jsonb_build_object(
                'label', a.label, 'city', a.city, 'city_code', a.city_code, 'area', a.area, 'street_address', a.street_address, 'details', a.details,
                'recipient_name', a.recipient_name, 'recipient_phone', a.recipient_phone, 'latitude', a.latitude, 'longitude', a.longitude)
            FROM addresses a WHERE a.id = orders.address_id
            SQL);
        DB::statement(<<<'SQL'
            UPDATE order_items SET name_ar = p.name_ar, name_en = p.name_en, size_ar = v.weight_label, size_en = v.weight_label_en
            FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = order_items.product_variant_id
            SQL);
        DB::statement(<<<'SQL'
            UPDATE payments SET refunded_at = e.at
            FROM (SELECT order_id, MAX(created_at) AS at FROM order_status_events WHERE status = 'cancelled' GROUP BY order_id) e
            WHERE e.order_id = payments.order_id AND payments.status = 'refunded'
            SQL);
    }

    public function down(): void
    {
        Schema::table('payments', fn (Blueprint $table) => $table->dropColumn('refunded_at'));
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn(['name_ar', 'name_en', 'size_ar', 'size_en']));
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('address_copy'));
    }
};
