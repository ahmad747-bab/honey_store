<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** «ما قدرت سلّم»: لماذا رجع المندوب بالطلب. الطلب يبقى «خرج للتوصيل» حتى يقرر المتجر */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            $table->timestamp('failed_at')->nullable();
            $table->string('failed_reason', 30)->nullable();   // مفتاح من FailedDelivery::REASONS
            $table->string('failed_note', 200)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('deliveries', fn (Blueprint $table) => $table->dropColumn(['failed_at', 'failed_reason', 'failed_note']));
    }
};
