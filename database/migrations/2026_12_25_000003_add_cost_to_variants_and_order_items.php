<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * الكلفة لحساب الربح: كلفة القطعة على الحجم، ونسخة منها على سطر الطلب وقت البيع
 * (فلا يتغيّر ربح طلب قديم إذا تغيّرت الكلفة بعده).
 * cost_price فارغة = لا نعرفها بعد، فتُستعمل كلفة تقديرية (store.estimated_cost_ratio).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', fn (Blueprint $table) => $table->decimal('cost_price', 12, 2)->nullable());
        Schema::table('order_items', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->nullable();
            $table->boolean('cost_estimated')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('product_variants', fn (Blueprint $table) => $table->dropColumn('cost_price'));
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn(['unit_cost', 'cost_estimated']));
    }
};
