<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * تعديلات صاحب المتجر على نصوص العسل ومنتجات الخلية (وقت ومكان الإنتاج، أطيب طريقة، طريقة الاستعمال، الملاحظات، واسمان)،
 * من database/seeders/data/catalog.json. الأسعار والمخزون والصور لا تتغيّر.
 */
return new class extends Migration
{
    public function up(): void
    {
        $catalog = json_decode(file_get_contents(database_path('seeders/data/catalog.json')), true, flags: JSON_THROW_ON_ERROR);

        foreach (array_merge(...array_column($catalog['categories'], 'products')) as $product) {
            $texts = array_map(
                fn (array $rows) => json_encode($rows, JSON_UNESCAPED_UNICODE),
                array_intersect_key($product, array_flip(['benefits_ar', 'benefits_en', 'specs_ar', 'specs_en'])),
            );
            DB::table('products')->where('slug', $product['slug'])->update($texts + ['name_ar' => $product['name_ar'], 'name_en' => $product['name_en']]);
        }
    }

    public function down(): void
    {
        // تعديل نصوص فقط: النصوص السابقة محفوظة في سجل git
    }
};
