<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * الموردون وطلبات التوريد.
 * قائمة أسعار المورد (بالكرتونة) ← طلب توريد ← جواب المورد مرة واحدة ← الاستلام (يزيد المخزون ويحسب كلفة القطعة).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('contact_name', 120)->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('city', 80)->nullable();
            $table->string('notes', 500)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('supplier_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('supplier_id')->constrained('suppliers')->cascadeOnDelete();
            $table->foreignId('product_variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->unsignedInteger('carton_size');
            $table->decimal('carton_price', 12, 2);
            $table->timestamps();
            $table->unique(['supplier_id', 'product_variant_id']);
        });

        Schema::create('supply_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('supplier_id')->constrained('suppliers')->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 16)->default('sent');
            $table->decimal('shipping_cost', 12, 2)->default(0);
            $table->string('notes', 500)->nullable();
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('received_at')->nullable();
            $table->timestamps();
            $table->index('status');
        });

        Schema::create('supply_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('supply_order_id')->constrained('supply_orders')->cascadeOnDelete();
            $table->foreignId('product_variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->unsignedInteger('cartons');
            $table->unsignedInteger('carton_size');
            $table->decimal('asked_price', 12, 2);              // سعر الكرتونة في الطلب
            $table->string('answer', 16)->nullable();           // agreed | other_price | unavailable
            $table->decimal('final_price', 12, 2)->nullable();  // سعر الكرتونة بعد الجواب
            $table->unsignedInteger('received_cartons')->nullable();
            $table->unsignedInteger('good_pieces')->nullable(); // الصالح للبيع فقط
            $table->decimal('unit_cost', 12, 2)->nullable();    // كلفة القطعة مع حصتها من الشحن
            $table->unique(['supply_order_id', 'product_variant_id']);
        });

        DB::statement("ALTER TABLE supply_orders ADD CONSTRAINT supply_orders_status_check CHECK (status IN ('sent', 'answered', 'received', 'cancelled'))");
        DB::statement("ALTER TABLE supply_order_items ADD CONSTRAINT supply_order_items_answer_check CHECK (answer IN ('agreed', 'other_price', 'unavailable'))");
        DB::statement('ALTER TABLE supply_order_items ADD CONSTRAINT supply_order_items_amounts_check CHECK (cartons > 0 AND carton_size > 0 AND asked_price > 0)');
    }

    public function down(): void
    {
        foreach (['supply_order_items', 'supply_orders', 'supplier_prices', 'suppliers'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
