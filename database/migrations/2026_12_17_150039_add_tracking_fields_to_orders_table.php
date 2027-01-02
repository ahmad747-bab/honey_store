<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            Schema::table('orders', function (Blueprint $table) {
    $table->string('tracking_status')->default('pending'); // pending, review, accepted, shipping, delivered
    $table->unsignedInteger('estimated_days')->default(2);
    $table->timestamp('accepted_at')->nullable();
    $table->timestamp('shipped_at')->nullable();
    $table->timestamp('delivered_at')->nullable();
    $table->decimal('latitude', 10, 7)->nullable();
    $table->decimal('longitude', 10, 7)->nullable();
});
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            Schema::table('orders', function (Blueprint $table) {
    $table->dropColumn([
        'tracking_status',
        'estimated_days',
        'accepted_at',
        'shipped_at',
        'delivered_at',
        'latitude',
        'longitude',
    ]);
});
        });
    }
};
