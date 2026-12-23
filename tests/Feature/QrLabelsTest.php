<?php

namespace Tests\Feature;

use Tests\TestCase;

/** كود العبوة: الرابط يفتح بطاقة المنتج، وصفحة الملصقات فيها كود لكل منتج */
class QrLabelsTest extends TestCase
{
    public function test_label_link_opens_the_product_card(): void
    {
        $this->get('/p/sidr-honey')->assertRedirect(url('/honey-types') . '#product-sidr-honey');
        $this->get('/p/bee-honeycomb')->assertRedirect(url('/bee-products') . '#product-bee-honeycomb');
        $this->get('/p/not-a-product')->assertNotFound();
    }

    public function test_labels_page_has_a_code_for_every_product(): void
    {
        $html = $this->get('/qr-labels')->assertOk()->getContent();
        $this->assertStringContainsString('data-code="' . route('product.scan', 'sidr-honey') . '"', $html);
        $this->assertSame(30, substr_count($html, 'data-code="'));
    }

    public function test_the_app_finds_the_same_product_by_its_label(): void
    {
        $this->getJson('/app/api/product-families/sidr-honey')->assertOk()->assertJsonPath('family.slug', 'sidr-honey');
    }
}
