<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * recipient_*: من يستلم الطلب إذا كان غير صاحب الحساب (فارغ = صاحب الحساب)، ليتصل المندوب بالشخص الصحيح.
 * deleted_at: عنوان حذفه الزبون وعليه طلبات سابقة: يختفي من عناوينه ويبقى في سجل الطلبات.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            $table->string('recipient_name', 160)->nullable();
            $table->string('recipient_phone', 20)->nullable();
            $table->timestamp('deleted_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('addresses', fn (Blueprint $table) => $table->dropColumn(['recipient_name', 'recipient_phone', 'deleted_at']));
    }
};
