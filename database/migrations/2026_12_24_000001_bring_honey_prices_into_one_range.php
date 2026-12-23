<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * أسعار العسل بمجال واحد: الكيلو لا يتجاوز 4,000 ليرة جديدة.
 * يُستبدل السعر القديم فقط، فإذا عدّله الأدمن يبقى تعديله كما هو.
 */
return new class extends Migration
{
    /** [السعر القديم، السعر الجديد] */
    private const PRICES = [
        'HONEY-05-1000' => [9500, 4000],   // السدر
        'HONEY-05-500'  => [5000, 2100],
        'HONEY-05-250'  => [2500, 1100],
        'HONEY-17-1000' => [5450, 3500],   // الجرجير
        'HONEY-17-500'  => [2800, 1800],
        'HONEY-17-250'  => [1450, 950],
        'HONEY-14-500'  => [2200, 1900],   // العاقول
    ];

    public function up(): void
    {
        foreach (self::PRICES as $sku => [$old, $new]) {
            DB::table('product_variants')->where('sku', $sku)->where('base_price', $old)->update(['base_price' => $new]);
        }
    }

    public function down(): void
    {
        foreach (self::PRICES as $sku => [$old, $new]) {
            DB::table('product_variants')->where('sku', $sku)->where('base_price', $new)->update(['base_price' => $old]);
        }
    }
};
