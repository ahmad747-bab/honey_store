<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * يملأ الفئات والمنتجات والعبوات من database/seeders/data/catalog.json
 * (البيانات التي كانت مكتوبة ثابتة في صفحتي أنواع العسل ومنتجات الخلية).
 *
 * آمن لإعادة التشغيل: يضيف الناقص فقط ولا يعدّل أي سجل موجود،
 * حتى لا يمسح أسعاراً أو مخزوناً عدّلها الأدمن لاحقاً.
 */
class CatalogSeeder extends Seeder
{
    /** المخزون الابتدائي لكل عبوة متوفرة (يعدّله الأدمن لاحقاً من لوحة التحكم) */
    public const DEFAULT_STOCK = 100;

    public function run(): void
    {
        $data = json_decode(file_get_contents(database_path('seeders/data/catalog.json')), true, flags: JSON_THROW_ON_ERROR);

        $created = ['categories' => 0, 'products' => 0, 'variants' => 0];

        DB::transaction(function () use ($data, &$created) {
            foreach ($data['categories'] as $categoryData) {
                $category = Category::firstOrCreate(
                    ['slug' => $categoryData['slug']],
                    [
                        'name_ar'    => $categoryData['name_ar'],
                        'name_en'    => $categoryData['name_en'],
                        'sort_order' => $categoryData['sort_order'],
                    ]
                );
                $created['categories'] += $category->wasRecentlyCreated ? 1 : 0;

                foreach ($categoryData['products'] as $productData) {
                    $product = Product::firstOrCreate(
                        ['slug' => $productData['slug']],
                        [
                            'category_id'      => $category->id,
                            'name_ar'          => $productData['name_ar'],
                            'name_en'          => $productData['name_en'],
                            'benefits_ar'      => $productData['benefits_ar'],
                            'benefits_en'      => $productData['benefits_en'],
                            'specs_ar'         => $productData['specs_ar'],
                            'specs_en'         => $productData['specs_en'],
                            'image_url'        => $productData['image_url'],
                            'detail_image_url' => $productData['detail_image_url'],
                            'is_active'        => true,
                            'sort_order'       => $productData['sort_order'],
                        ]
                    );
                    $created['products'] += $product->wasRecentlyCreated ? 1 : 0;

                    foreach ($productData['variants'] as $variantData) {
                        $variant = ProductVariant::firstOrCreate(
                            ['sku' => $variantData['sku']],
                            [
                                'product_id'      => $product->id,
                                'weight_label'    => $variantData['weight_label'],
                                'weight_label_en' => $variantData['weight_label_en'],
                                'weight_grams'    => $variantData['weight_grams'],
                                'base_price'      => $variantData['price'],
                                'stock_quantity'  => $variantData['is_active'] ? self::DEFAULT_STOCK : 0,
                                'image_url'       => $variantData['image_url'],
                                'is_active'       => $variantData['is_active'],
                                'sort_order'      => $variantData['sort_order'],
                            ]
                        );
                        $created['variants'] += $variant->wasRecentlyCreated ? 1 : 0;
                    }
                }
            }
        });

        $this->command?->info(sprintf(
            'Catalog: +%d categories, +%d products, +%d variants (existing records left untouched).',
            $created['categories'], $created['products'], $created['variants']
        ));
    }
}
