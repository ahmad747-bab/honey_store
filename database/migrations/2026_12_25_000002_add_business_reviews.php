<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** مراجعة الحسابات التجارية من لوحة الإدارة: رسالة للزبون، طلب معلومات، وسجل القرارات */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('business_profiles', function (Blueprint $table) {
            $table->text('review_note')->nullable();              // آخر رسالة من المتجر لصاحب الحساب
            $table->timestamp('info_requested_at')->nullable();   // الحساب قيد المراجعة وننتظر رد صاحبه
            $table->jsonb('reviews')->nullable();                 // [{decision, note, by, at}] الأقدم أولاً
        });
    }

    public function down(): void
    {
        Schema::table('business_profiles', fn (Blueprint $table) => $table->dropColumn(['review_note', 'info_requested_at', 'reviews']));
    }
};
