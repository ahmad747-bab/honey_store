<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * تجهيز جداول الكتالوج لعرض المنتجات من قاعدة البيانات بدل الكتابة الثابتة في الصفحات:
 * - معرّف نصي (slug) وترتيب عرض للفئات والمنتجات.
 * - صورة تفاصيل للمنتج، وصورة ووزن بالغرام وتسمية إنجليزية وحالة تفعيل لكل عبوة.
 * - إضافة "شام كاش" لطرق الدفع المسموحة في الطلبات والمدفوعات.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            if (! Schema::hasColumn('categories', 'slug')) {
                $table->string('slug', 100)->nullable()->unique();
            }
            if (! Schema::hasColumn('categories', 'sort_order')) {
                $table->integer('sort_order')->default(0);
            }
        });

        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'slug')) {
                $table->string('slug', 150)->nullable()->unique();
            }
            if (! Schema::hasColumn('products', 'detail_image_url')) {
                $table->string('detail_image_url', 255)->nullable();
            }
            if (! Schema::hasColumn('products', 'sort_order')) {
                $table->integer('sort_order')->default(0);
            }
        });

        Schema::table('product_variants', function (Blueprint $table) {
            if (! Schema::hasColumn('product_variants', 'weight_label_en')) {
                $table->string('weight_label_en', 50)->nullable();
            }
            if (! Schema::hasColumn('product_variants', 'weight_grams')) {
                $table->integer('weight_grams')->nullable();
            }
            if (! Schema::hasColumn('product_variants', 'image_url')) {
                $table->string('image_url', 255)->nullable();
            }
            // عبوة غير مفعّلة = تظهر "غير متوفر حالياً" ولا يمكن طلبها (يفعّلها الأدمن لاحقاً)
            if (! Schema::hasColumn('product_variants', 'is_active')) {
                $table->boolean('is_active')->default(true);
            }
            if (! Schema::hasColumn('product_variants', 'sort_order')) {
                $table->integer('sort_order')->default(0);
            }
        });

        $this->setPaymentMethods(['cash_on_delivery', 'online_gateway', 'bank_transfer', 'sham_cash']);
    }

    public function down(): void
    {
        $this->setPaymentMethods(['cash_on_delivery', 'online_gateway', 'bank_transfer']);

        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn(['weight_label_en', 'weight_grams', 'image_url', 'is_active', 'sort_order']);
        });
        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropColumn(['slug', 'detail_image_url', 'sort_order']);
        });
        Schema::table('categories', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropColumn(['slug', 'sort_order']);
        });
    }

    private function setPaymentMethods(array $methods): void
    {
        $list = implode(', ', array_map(fn ($m) => "'{$m}'", $methods));

        foreach (['orders', 'payments'] as $table) {
            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS {$table}_payment_method_check");
            DB::statement("ALTER TABLE {$table} ADD CONSTRAINT {$table}_payment_method_check CHECK (payment_method IN ({$list}))");
        }
    }
};
