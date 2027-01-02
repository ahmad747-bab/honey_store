<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * السلة: زر تفريغ السلة كلها (بكبستين للتأكيد) موجود بكل صفحة فيها السلة.
 * السلوك نفسه (التجهيز 4 ثواني ثم التفريغ) مجرَّب بالمتصفح.
 */
class CartDrawerTest extends TestCase
{
    public function test_cart_has_an_empty_cart_button_with_confirmation(): void
    {
        foreach (['/', '/honey-types', '/bee-products'] as $page) {
            $this->get($page)
                ->assertOk()
                ->assertSee('data-cart-clear', false)
                ->assertSee("Alpine.store('cart').clear()", false)
                ->assertSee('اكبس مرة تانية للتأكيد', false);
        }
    }
}
