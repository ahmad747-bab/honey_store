<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Services\Store\Contracts\CatalogService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * صفحات المتجر تعرض الكتالوج والأسعار من قاعدة البيانات (عبر CatalogService).
 */
class StorePagesTest extends TestCase
{
    use StoreFixtures;

    public function test_all_public_pages_load(): void
    {
        foreach (['/', '/honey-types', '/bee-products', '/about', '/vision', '/mission', '/goals', '/why', '/access'] as $uri) {
            $this->get($uri)->assertOk();
        }
    }

    public function test_home_shows_live_product_counts(): void
    {
        $this->get('/')->assertOk()->assertViewHas('honeyCount', 17)->assertViewHas('hiveCount', 13);
    }

    public function test_honey_page_lists_products_with_db_prices(): void
    {
        $this->get('/honey-types')
            ->assertOk()
            ->assertSee('عسل السدر')
            ->assertSee('عسل الأشواك')
            ->assertSee('5,000 ليرة جديدة')       // عسل السدر 500 غ
            ->assertSee('غير متوفر حالياً');       // عسل السدر 30 غ غير متوفر
    }

    public function test_bee_products_page_lists_hive_products(): void
    {
        $this->get('/bee-products')->assertOk()->assertSee('خبز النحل')->assertSee('شهد العسل');
    }

    public function test_price_change_in_database_shows_on_page(): void
    {
        $this->variant('HONEY-05-500')->update(['base_price' => 5555]);

        $this->get('/honey-types')->assertSee('5,555 ليرة جديدة');
    }

    public function test_inactive_product_is_hidden(): void
    {
        Product::where('slug', 'sidr-honey')->update(['is_active' => false]);

        $this->get('/honey-types')->assertOk()->assertDontSee('عسل السدر');
    }

    public function test_approved_pharmacist_sees_discounted_price_and_pending_does_not(): void
    {
        $this->actingAs($this->makeBusiness('pharmacist', 'approved'))
            ->get('/honey-types')->assertSee('4,500 ليرة جديدة');   // 5000 - 10%

        $this->actingAs($this->makeBusiness('pharmacist', 'pending'))
            ->get('/honey-types')->assertDontSee('4,500 ليرة جديدة');
    }

    public function test_catalog_service_shape_is_ready_for_the_views(): void
    {
        $products = app(CatalogService::class)->productsFor('honey');

        $this->assertCount(17, $products);
        $sidr = collect($products)->firstWhere('slug', 'sidr-honey');
        $this->assertSame('Sidr Honey', $sidr['nameEn']);
        $this->assertCount(3, $sidr['benefitsAr']);
        $this->assertCount(4, $sidr['variants']);

        $v500 = collect($sidr['variants'])->firstWhere('labelEn', '500 g');
        $this->assertSame(5000.0, $v500['price']);
        $this->assertSame('available', $v500['status']);
        $this->assertSame(100, $v500['stock']);

        $this->assertSame('unavailable', collect($sidr['variants'])->firstWhere('labelEn', '30 g')['status']);
    }

    public function test_out_of_stock_status(): void
    {
        $this->variant('HONEY-05-500')->update(['stock_quantity' => 0]);

        $sidr = collect(app(CatalogService::class)->productsFor('honey'))->firstWhere('slug', 'sidr-honey');
        $this->assertSame('out_of_stock', collect($sidr['variants'])->firstWhere('labelEn', '500 g')['status']);
    }
}
