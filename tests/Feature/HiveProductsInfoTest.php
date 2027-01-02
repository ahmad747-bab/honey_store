<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * معلومات منتجات الخلية (ما هو، الفوائد، طريقة الاستعمال، تنبيه): في القاعدة، في الصفحة، وعند المساعد.
 */
class HiveProductsInfoTest extends TestCase
{
    public function test_every_hive_product_has_what_it_is_benefits_and_usage_in_both_languages(): void
    {
        $hive = Product::whereHas('category', fn ($q) => $q->where('slug', 'hive-products'))->get();

        $this->assertCount(13, $hive);
        foreach ($hive as $product) {
            $this->assertNotEmpty($product->benefits_ar, $product->slug);
            $this->assertCount(count($product->benefits_ar), $product->benefits_en, $product->slug);
            $labelsAr = array_column($product->specs_ar, 'label');
            $labelsEn = array_column($product->specs_en, 'label');
            $this->assertContains('ما هو', $labelsAr, $product->slug);
            $this->assertContains('طريقة الاستعمال', $labelsAr, $product->slug);
            $this->assertContains('What it is', $labelsEn, $product->slug);
            $this->assertContains('How to use', $labelsEn, $product->slug);
        }
    }

    public function test_hive_cards_open_in_place_with_benefits_and_usage(): void
    {
        $this->get('/bee-products')
            ->assertOk()
            ->assertSee('hive-toggle', false)
            ->assertSee('toggleHiveCard(', false)
            ->assertSeeText('✨ الفوائد والاستخدام')
            ->assertSee('درع الخلية الطبيعي', false);   // المعلومات تصل للصفحة من القاعدة
    }

    public function test_the_assistant_knows_hive_product_details(): void
    {
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode(['reply' => 'تفضل', 'products' => []])]]]])]);

        $this->postJson('/chatbot/message', ['message' => 'كيف بستعمل العكبر العدسي؟'], ['Accept-Language' => 'ar'])->assertOk();

        Http::assertSent(fn ($request) => str_contains($request['messages'][0]['content'], 'حبة صغيرة تُمضغ أو تُبلع'));
    }
}
