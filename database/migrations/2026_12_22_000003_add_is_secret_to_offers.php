<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** عرض سرّي: لا يظهر ولا يُحسب سعره إلا للزبون الذي كشفه من "الخلية" في صفحة العروض. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offers', fn (Blueprint $table) => $table->boolean('is_secret')->default(false));
    }

    public function down(): void
    {
        Schema::table('offers', fn (Blueprint $table) => $table->dropColumn('is_secret'));
    }
};
