<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * روابط التوصيل بلا حساب:
 * users.courier_token = صفحة المندوب (رابط ثابت لكل مندوب)، deliveries.track_token = تتبّع الزبون لطلبه.
 * الجديد يأخذ رمزه وحده من الموديل، وهنا نعبّي الموجود قبلاً.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->string('courier_token', 40)->nullable()->unique());
        Schema::table('deliveries', fn (Blueprint $table) => $table->string('track_token', 40)->nullable()->unique());

        foreach (DB::table('users')->where('role', 'courier')->pluck('id') as $id) {
            DB::table('users')->where('id', $id)->update(['courier_token' => Str::random(24)]);
        }
        foreach (DB::table('deliveries')->pluck('id') as $id) {
            DB::table('deliveries')->where('id', $id)->update(['track_token' => Str::random(24)]);
        }
    }

    public function down(): void
    {
        Schema::table('deliveries', fn (Blueprint $table) => $table->dropColumn('track_token'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('courier_token'));
    }
};
