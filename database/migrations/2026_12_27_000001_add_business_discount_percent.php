<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** خصم خاص لحساب تجاري بعينه (0 لـ 50). فارغ = النسبة العادية لنوع نشاطه من config/store.php */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_profiles', fn (Blueprint $table) => $table->unsignedTinyInteger('discount_percent')->nullable());
    }

    public function down(): void
    {
        Schema::table('business_profiles', fn (Blueprint $table) => $table->dropColumn('discount_percent'));
    }
};
