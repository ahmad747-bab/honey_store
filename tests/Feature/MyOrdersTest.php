<?php

namespace Tests\Feature;

use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * صفحة "طلباتي" والإلغاء.
 */
class MyOrdersTest extends TestCase
{
    use StoreFixtures;

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/account/orders')->assertRedirect(route('auth.access'));
    }

    public function test_user_sees_only_own_orders(): void
    {
        $mine = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 2]);
        $theirs = $this->placeOrder($this->makeCustomer(), ['HONEY-01-250' => 1]);

        $this->actingAs($user)->get('/account/orders')
            ->assertOk()
            ->assertSee('>#' . $mine->id . '</span>', false)
            ->assertDontSee('>#' . $theirs->id . '</span>', false)
            ->assertSee('عسل السدر')
            ->assertSee('قيد المراجعة');
    }

    public function test_empty_state(): void
    {
        $this->actingAs($this->makeCustomer())->get('/account/orders')->assertOk()->assertSee('لا توجد طلبات بعد');
    }

    public function test_pending_order_can_be_cancelled_and_stock_returns(): void
    {
        $order = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 3]);
        $this->assertSame(97, $this->variant('HONEY-05-500')->stock_quantity);

        $this->actingAs($user)->post("/account/orders/{$order->id}/cancel")->assertSessionHas('flash');

        $order->refresh()->load(['payment', 'delivery']);
        $this->assertSame('cancelled', $order->order_status);
        $this->assertSame('failed', $order->payment->status);
        $this->assertSame('failed', $order->delivery->delivery_status);
        $this->assertSame(100, $this->variant('HONEY-05-500')->stock_quantity);

        // إلغاء مكرر لا يعيد المخزون مرة ثانية
        $this->actingAs($user)->post("/account/orders/{$order->id}/cancel")->assertSessionHas('flash_error');
        $this->assertSame(100, $this->variant('HONEY-05-500')->stock_quantity);
    }

    public function test_order_being_prepared_cannot_be_cancelled(): void
    {
        $order = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 1]);
        $order->update(['order_status' => 'preparing']);

        $this->actingAs($user)->post("/account/orders/{$order->id}/cancel")->assertSessionHas('flash_error');
        $this->assertSame('preparing', $order->fresh()->order_status);
    }

    public function test_cannot_cancel_someone_elses_order(): void
    {
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);

        $this->actingAs($this->makeCustomer())->post("/account/orders/{$order->id}/cancel")->assertNotFound();
        $this->assertSame('pending', $order->fresh()->order_status);
    }

    public function test_unknown_or_invalid_order_id(): void
    {
        $user = $this->makeCustomer();
        $this->actingAs($user)->post('/account/orders/999999/cancel')->assertNotFound();
        $this->actingAs($user)->post('/account/orders/abc/cancel')->assertNotFound();
    }
}
