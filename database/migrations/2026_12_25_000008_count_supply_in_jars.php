<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * التوريد بالمرطبان بدل الكرتونة: وحدة واحدة من الطلب للمخزون للكلفة.
 * الموجود يتحوّل: الكمية = الكراتين × ما فيها، والسعر = سعر الكرتونة ÷ ما فيها.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('supplier_prices', fn (Blueprint $table) => $table->renameColumn('carton_price', 'unit_price'));
        DB::statement('UPDATE supplier_prices SET unit_price = GREATEST(0.01, ROUND(unit_price / carton_size, 2))');
        Schema::table('supplier_prices', fn (Blueprint $table) => $table->dropColumn('carton_size'));

        DB::statement('ALTER TABLE supply_order_items DROP CONSTRAINT supply_order_items_amounts_check');
        Schema::table('supply_order_items', function (Blueprint $table) {
            $table->renameColumn('cartons', 'quantity');
            $table->renameColumn('received_cartons', 'received_quantity');
            $table->renameColumn('good_pieces', 'good_quantity');   // السليم الذي دخل المخزون
        });
        DB::statement('UPDATE supply_order_items SET quantity = quantity * carton_size, received_quantity = received_quantity * carton_size,
            asked_price = GREATEST(0.01, ROUND(asked_price / carton_size, 2)), final_price = GREATEST(0.01, ROUND(final_price / carton_size, 2)) WHERE final_price IS NOT NULL');
        DB::statement('UPDATE supply_order_items SET quantity = quantity * carton_size, asked_price = GREATEST(0.01, ROUND(asked_price / carton_size, 2)) WHERE final_price IS NULL');
        Schema::table('supply_order_items', fn (Blueprint $table) => $table->dropColumn('carton_size'));
        DB::statement('ALTER TABLE supply_order_items ADD CONSTRAINT supply_order_items_amounts_check CHECK (quantity > 0 AND asked_price > 0)');
    }

    /** يرجع للكراتين بكرتونة فيها مرطبان واحد: الأرقام والمجاميع تبقى صحيحة */
    public function down(): void
    {
        Schema::table('supplier_prices', function (Blueprint $table) {
            $table->renameColumn('unit_price', 'carton_price');
            $table->unsignedInteger('carton_size')->default(1);
        });
        DB::statement('ALTER TABLE supply_order_items DROP CONSTRAINT supply_order_items_amounts_check');
        Schema::table('supply_order_items', function (Blueprint $table) {
            $table->renameColumn('quantity', 'cartons');
            $table->renameColumn('received_quantity', 'received_cartons');
            $table->renameColumn('good_quantity', 'good_pieces');
            $table->unsignedInteger('carton_size')->default(1);
        });
        DB::statement('ALTER TABLE supply_order_items ADD CONSTRAINT supply_order_items_amounts_check CHECK (cartons > 0 AND carton_size > 0 AND asked_price > 0)');
    }
};
