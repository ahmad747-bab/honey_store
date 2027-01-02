<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * معلومات منتجات الخلية (ما هو، الفوائد، طريقة الاستعمال، تنبيه) من database/seeders/data/catalog.json.
 * تُملأ فقط للمنتج الذي معلوماته فارغة، حتى لا تُمسح تعديلات لاحقة من لوحة الإدارة.
 */
return new class extends Migration
{
    public function up(): void
    {
        $catalog = json_decode(file_get_contents(database_path('seeders/data/catalog.json')), true);

        foreach ($catalog['categories'] as $category) {
            foreach ($category['products'] as $product) {
                if (empty($product['benefits_ar']) && empty($product['specs_ar'])) {
                    continue;
                }

                $row = DB::table('products')->where('slug', $product['slug'])->first(['id', 'benefits_ar', 'specs_ar']);
                $isEmpty = fn ($json) => $json === null || $json === '' || $json === '[]' || json_decode($json, true) === [];
                if (! $row || ! ($isEmpty($row->benefits_ar) && $isEmpty($row->specs_ar))) {
                    continue;
                }

                DB::table('products')->where('id', $row->id)->update([
                    'benefits_ar' => json_encode($product['benefits_ar'], JSON_UNESCAPED_UNICODE),
                    'benefits_en' => json_encode($product['benefits_en'], JSON_UNESCAPED_UNICODE),
                    'specs_ar'    => json_encode($product['specs_ar'], JSON_UNESCAPED_UNICODE),
                    'specs_en'    => json_encode($product['specs_en'], JSON_UNESCAPED_UNICODE),
                ]);
            }
        }
    }

    public function down(): void
    {
        // المعلومات قد تكون عُدّلت بعد الإضافة: لا نحذفها تلقائياً
    }
};
