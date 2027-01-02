<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** ما يحتاجه ربط التطبيق: تفاصيل طلب التاجر/الصيدلي، رسائل "تواصل معنا"، ومرحلة "وصل المندوب" */
return new class extends Migration
{
    private const STATUSES = ['pending_assignment', 'assigned', 'picked_up', 'on_the_way', 'delivered', 'failed'];

    public function up(): void
    {
        Schema::table('business_profiles', function (Blueprint $table) {
            $table->jsonb('application')->nullable();
        });

        Schema::create('support_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reference', 20)->unique();
            $table->string('idempotency_key', 100)->unique();
            $table->string('full_name', 160);
            $table->string('email', 150);
            $table->string('inquiry_type', 40);
            $table->string('order_reference', 40)->nullable();
            $table->string('subject', 200);
            $table->text('message');
            $table->string('status', 20)->default('new');
            $table->timestamps();
        });

        $this->statuses([...self::STATUSES, 'arrived']);
    }

    public function down(): void
    {
        DB::table('deliveries')->where('delivery_status', 'arrived')->update(['delivery_status' => 'on_the_way']);
        $this->statuses(self::STATUSES);
        Schema::dropIfExists('support_messages');
        Schema::table('business_profiles', fn (Blueprint $table) => $table->dropColumn('application'));
    }

    private function statuses(array $allowed): void
    {
        DB::statement('ALTER TABLE deliveries DROP CONSTRAINT IF EXISTS deliveries_delivery_status_check');
        DB::statement("ALTER TABLE deliveries ADD CONSTRAINT deliveries_delivery_status_check CHECK (delivery_status IN ('" . implode("','", $allowed) . "'))");
    }
};
