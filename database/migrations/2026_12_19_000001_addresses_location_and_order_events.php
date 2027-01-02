<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * - العناوين: رمز المحافظة (نفس قائمة تطبيق HoneyFlow) + المنطقة/الحي + تفاصيل إضافية.
 *   (latitude / longitude موجودة مسبقاً وتُستخدم الآن لتحديد الموقع على الخريطة.)
 * - سجل حالات الطلب مع الوقت، لعرض "وين صار طلبي" كخط زمني.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            if (! Schema::hasColumn('addresses', 'city_code')) {
                $table->string('city_code', 32)->nullable();
            }
            if (! Schema::hasColumn('addresses', 'area')) {
                $table->string('area', 160)->nullable();
            }
            if (! Schema::hasColumn('addresses', 'details')) {
                $table->text('details')->nullable();
            }
        });

        // تحويل المدن المكتوبة سابقاً إلى رمز المحافظة إن طابقت الاسم
        foreach (config('store.cities') as $code => $names) {
            DB::table('addresses')->whereNull('city_code')
                ->where(fn ($q) => $q->where('city', $names['ar'])->orWhereRaw('lower(city) = ?', [mb_strtolower($names['en'])]))
                ->update(['city_code' => $code]);
        }

        if (! Schema::hasTable('order_status_events')) {
            Schema::create('order_status_events', function (Blueprint $table) {
                $table->id();
                $table->integer('order_id');
                $table->string('status', 32);
                $table->text('note')->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
                $table->index(['order_id', 'created_at']);
            });

            // الطلبات الموجودة: حدث "تم الاستلام" بتاريخ إنشائها + الحالة الحالية إن تغيّرت
            DB::statement("INSERT INTO order_status_events (order_id, status, created_at)
                           SELECT id, 'pending', created_at FROM orders");
            DB::statement("INSERT INTO order_status_events (order_id, status, created_at)
                           SELECT id, order_status, created_at FROM orders WHERE order_status <> 'pending'");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_status_events');
        Schema::table('addresses', function (Blueprint $table) {
            foreach (['city_code', 'area', 'details'] as $column) {
                if (Schema::hasColumn('addresses', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
