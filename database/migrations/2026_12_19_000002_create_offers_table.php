<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * العروض: على منتج كامل (كل الأحجام) أو على حجم واحد منه.
 * - نسبة حسم (percent) أو سعر جديد ثابت (price، لحجم واحد فقط).
 * - تبدأ وتنتهي بتواريخ (ends_at فارغ = مفتوح حتى إيقافه).
 * - عند تعارض العرض مع حسم الحساب التجاري يُطبَّق الأفضل للزبون فقط (لا تراكم).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained('product_variants')->cascadeOnDelete();
            $table->string('discount_type', 16)->default('percent');
            $table->decimal('discount_value', 12, 2);
            $table->string('title_ar', 120)->nullable();
            $table->string('title_en', 120)->nullable();
            $table->timestamp('starts_at')->useCurrent();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['product_id', 'is_active']);
        });

        DB::statement("ALTER TABLE offers ADD CONSTRAINT offers_discount_type_check CHECK (discount_type IN ('percent', 'price'))");
        DB::statement("ALTER TABLE offers ADD CONSTRAINT offers_percent_range_check CHECK (discount_type <> 'percent' OR (discount_value > 0 AND discount_value < 100))");
        DB::statement("ALTER TABLE offers ADD CONSTRAINT offers_price_needs_variant_check CHECK (discount_type <> 'price' OR (product_variant_id IS NOT NULL AND discount_value > 0))");
        DB::statement('ALTER TABLE offers ADD CONSTRAINT offers_dates_check CHECK (ends_at IS NULL OR ends_at > starts_at)');
    }

    public function down(): void
    {
        Schema::dropIfExists('offers');
    }
};
