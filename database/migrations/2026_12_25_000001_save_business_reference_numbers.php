<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * رقم قيد نقابة الصيادلة / السجل التجاري، ووصف النشاط الآخر: نموذج التسجيل كان يطلبهم ولا يُحفظون،
 * والأدمن يحتاجهم قبل الموافقة على الحساب.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_profiles', function (Blueprint $table) {
            $table->string('reference_number', 60)->nullable();
            $table->string('activity', 150)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('business_profiles', fn (Blueprint $table) => $table->dropColumn(['reference_number', 'activity']));
    }
};
