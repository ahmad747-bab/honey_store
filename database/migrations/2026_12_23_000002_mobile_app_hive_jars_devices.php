<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ميزات التطبيق: "خليتي" (مكافأة الطلبات)، "خزانتي" (مرطبانات الزبون)، وأجهزة الإشعارات */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('discount_amount', 12, 2)->default(0);   // خصم على مجموع الطلب (total_price بعد الخصم)
        });

        Schema::create('hive_rewards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('cycle');                        // الخلية الأولى، الثانية...
            $table->unsignedSmallInteger('percent');
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();   // الطلب الذي استعملها
            $table->timestamps();
            $table->unique(['user_id', 'cycle']);
        });

        Schema::create('honey_jars', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('product_variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->unsignedSmallInteger('spoons_per_day')->default(2);
            $table->timestamp('opened_at');
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();
        });

        Schema::create('app_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('channel', 10);                           // web = متصفح أو آيفون، expo = ملف APK
            $table->text('address');                                 // رابط الاشتراك أو رمز Expo
            $table->string('address_hash', 64)->unique();
            $table->jsonb('keys')->nullable();                       // مفاتيح تشفير Web Push
            $table->string('locale', 5)->default('ar');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_devices');
        Schema::dropIfExists('honey_jars');
        Schema::dropIfExists('hive_rewards');
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('discount_amount'));
    }
};
