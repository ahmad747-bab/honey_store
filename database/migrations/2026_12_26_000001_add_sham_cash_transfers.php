<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * store_settings: ما يغيّره الأدمن من اللوحة (حساب شام كاش وباركوده)، ولا يُكتب بالكود.
 * payments: تحويل شام كاش كما أرسله الزبون. رقم العملية في transaction_ref الموجود من قبل.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_settings', function (Blueprint $table) {
            $table->string('name', 60)->primary();
            $table->jsonb('value');
            $table->timestamps();
        });
        Schema::table('payments', function (Blueprint $table) {
            $table->string('receipt_path')->nullable();       // صورة التحويل، بمجلد خاص
            $table->timestamp('sent_at')->nullable();         // الزبون قال إنه حوّل
            $table->timestamp('not_found_at')->nullable();    // المتجر ما لقى التحويل، وطلبه من الزبون من جديد
        });
    }

    public function down(): void
    {
        Schema::table('payments', fn (Blueprint $table) => $table->dropColumn(['receipt_path', 'sent_at', 'not_found_at']));
        Schema::dropIfExists('store_settings');
    }
};
