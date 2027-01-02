<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * نصوص منتجات الخلية من معلومات صاحب المتجر (ما هو، الفوائد، تنبيه قصير) والأسماء متل المطبوع على العلب،
 * من database/seeders/data/catalog.json. طريقة الاستعمال بقيت كما هي.
 */
return new class extends Migration
{
    public function up(): void
    {
        $catalog = json_decode(file_get_contents(database_path('seeders/data/catalog.json')), true);

        foreach ($catalog['categories'] as $category) {
            foreach ($category['products'] as $product) {
                if (! str_starts_with($product['slug'], 'bee-')) {
                    continue;
                }
                $json = fn (string $key) => json_encode($product[$key], JSON_UNESCAPED_UNICODE);
                DB::table('products')->where('slug', $product['slug'])->update([
                    'name_ar'     => $product['name_ar'],
                    'name_en'     => $product['name_en'],
                    'benefits_ar' => $json('benefits_ar'),
                    'benefits_en' => $json('benefits_en'),
                    'specs_ar'    => $json('specs_ar'),
                    'specs_en'    => $json('specs_en'),
                ]);
            }
        }
    }

    public function down(): void
    {
        // تعديل نصوص فقط: النصوص السابقة محفوظة في سجل git
    }
};
