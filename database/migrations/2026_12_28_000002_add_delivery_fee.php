<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * رسوم توصيل الطلب كما كانت وقت الشراء، وهي داخلة في total_price.
 * null: طلب من قبل الرسوم، أو لمحافظة بلا سعر (المتجر يخبر الزبون). 0: توصيل مجاني.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->decimal('delivery_fee', 12, 2)->nullable());
    }

    public function down(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('delivery_fee'));
    }
};
