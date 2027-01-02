<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * صفحة المورد: رابط خاص بكل مورد يجاوب منه على الطلبات ويعدّل أسعاره.
 * priced = المورد عطى سعراً آخر من صفحته، والقرار عند المتجر.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('suppliers', fn (Blueprint $table) => $table->string('token', 40)->nullable()->unique());
        foreach (DB::table('suppliers')->pluck('id') as $id) {
            DB::table('suppliers')->where('id', $id)->update(['token' => Str::random(24)]);
        }
        Schema::table('supply_orders', fn (Blueprint $table) => $table->string('answered_by', 8)->nullable());   // supplier | admin
        $this->statuses(['sent', 'priced', 'answered', 'received', 'cancelled']);
    }

    public function down(): void
    {
        DB::table('supply_orders')->where('status', 'priced')->update(['status' => 'answered']);
        $this->statuses(['sent', 'answered', 'received', 'cancelled']);
        Schema::table('supply_orders', fn (Blueprint $table) => $table->dropColumn('answered_by'));
        Schema::table('suppliers', fn (Blueprint $table) => $table->dropColumn('token'));
    }

    private function statuses(array $allowed): void
    {
        DB::statement('ALTER TABLE supply_orders DROP CONSTRAINT supply_orders_status_check');
        DB::statement("ALTER TABLE supply_orders ADD CONSTRAINT supply_orders_status_check CHECK (status IN ('" . implode("', '", $allowed) . "'))");
    }
};
