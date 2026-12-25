<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * جوالات فعّلت التنبيهات من صفحات الموقع: المورد والمندوب من رابطهم، والزبون من حسابه أو من رابط التتبّع.
 * المتصفح يعطي اشتراكاً واحداً للموقع كله، فالجوال نفسه ممكن يكون لأكثر من شخص (owner + owner_id).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('page_devices', function (Blueprint $table) {
            $table->id();
            $table->string('owner', 10);                             // supplier | courier | customer | order
            $table->unsignedBigInteger('owner_id');
            $table->text('address');
            $table->string('address_hash', 64);
            $table->jsonb('keys');
            $table->string('locale', 5)->default('ar');
            $table->timestamps();
            $table->unique(['owner', 'owner_id', 'address_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_devices');
    }
};
