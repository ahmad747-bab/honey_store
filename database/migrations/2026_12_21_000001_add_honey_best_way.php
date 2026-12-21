<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * "أطيب طريقة" لكل نوع عسل (سطر واحد بطريقة أكل لذيذة) من database/seeders/data/catalog.json.
 * تُضاف كآخر بند في specs_ar / specs_en فقط إذا لم تكن موجودة، وباقي المواصفات تبقى كما هي.
 */
return new class extends Migration
{
    private const LABEL_AR = 'أطيب طريقة';

    public function up(): void
    {
        $catalog = json_decode(file_get_contents(database_path('seeders/data/catalog.json')), true);

        foreach ($catalog['categories'] as $category) {
            foreach ($category['products'] as $product) {
                $i = array_search(self::LABEL_AR, array_column($product['specs_ar'] ?? [], 'label'), true);
                if ($i === false) {
                    continue;
                }

                $row = DB::table('products')->where('slug', $product['slug'])->first(['id', 'specs_ar', 'specs_en']);
                if (! $row) {
                    continue;
                }
                $specsAr = json_decode($row->specs_ar ?? '[]', true) ?: [];
                $specsEn = json_decode($row->specs_en ?? '[]', true) ?: [];
                if (in_array(self::LABEL_AR, array_column($specsAr, 'label'), true)) {
                    continue;
                }

                // نحافظ على تطابق الفهارس بين العربي والإنكليزي
                $specsEn = array_pad($specsEn, count($specsAr), ['label' => '', 'text' => '']);
                $specsAr[] = $product['specs_ar'][$i];
                $specsEn[] = $product['specs_en'][$i] ?? $product['specs_ar'][$i];

                DB::table('products')->where('id', $row->id)->update([
                    'specs_ar' => json_encode($specsAr, JSON_UNESCAPED_UNICODE),
                    'specs_en' => json_encode($specsEn, JSON_UNESCAPED_UNICODE),
                ]);
            }
        }
    }

    public function down(): void
    {
        foreach (DB::table('products')->get(['id', 'specs_ar', 'specs_en']) as $row) {
            $specsAr = json_decode($row->specs_ar ?? '[]', true) ?: [];
            $i = array_search(self::LABEL_AR, array_column($specsAr, 'label'), true);
            if ($i === false) {
                continue;
            }
            $specsEn = json_decode($row->specs_en ?? '[]', true) ?: [];
            array_splice($specsAr, $i, 1);
            array_splice($specsEn, $i, 1);
            DB::table('products')->where('id', $row->id)->update([
                'specs_ar' => json_encode($specsAr, JSON_UNESCAPED_UNICODE),
                'specs_en' => json_encode($specsEn, JSON_UNESCAPED_UNICODE),
            ]);
        }
    }
};
