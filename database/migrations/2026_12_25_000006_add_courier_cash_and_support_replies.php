<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** كاش المندوبين: كل تسليم للمتجر سجل، والدفعة تعرف بأي تسليم وصلت. ورد المتجر على رسائل التواصل */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courier_settlements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('courier_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->unsignedInteger('orders_count');
            $table->timestamp('created_at')->useCurrent();
        });
        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('settlement_id')->nullable()->constrained('courier_settlements')->nullOnDelete();
        });
        Schema::table('support_messages', function (Blueprint $table) {
            $table->text('reply')->nullable();
            $table->timestamp('replied_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('support_messages', fn (Blueprint $table) => $table->dropColumn(['reply', 'replied_at']));
        Schema::table('payments', fn (Blueprint $table) => $table->dropConstrainedForeignId('settlement_id'));
        Schema::dropIfExists('courier_settlements');
    }
};
