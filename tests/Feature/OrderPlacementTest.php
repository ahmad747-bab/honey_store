<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Order;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * إنشاء الطلب من السلة: الأسعار من الخادم، المخزون، العنوان، الدفع والتوصيل.
 */
class OrderPlacementTest extends TestCase
{
    use StoreFixtures;

    public function test_guest_cannot_order(): void
    {
        $this->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [
            ['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1],
        ]])->assertUnauthorized();

        $this->assertSame(0, Order::count());
    }

    public function test_order_is_saved_with_items_payment_delivery_and_stock_is_reduced(): void
    {
        $user = $this->makeCustomer();

        $response = $this->actingAs($user)->postJson('/orders', [
            'city_code'      => 'damascus',
            'area'           => 'المزة',
            'street_address' => 'المزة - شارع الجلاء',
            'payment_method' => 'sham_cash',
            'items'          => [
                ['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 2],
                ['product_variant_id' => $this->variant('HIVE-BREAD-250')->id, 'quantity' => 3],
            ],
        ])->assertCreated();

        $order = Order::with(['items', 'address', 'payment', 'delivery'])->findOrFail($response->json('order.id'));

        $this->assertSame($user->id, $order->user_id);
        $this->assertSame(5, $order->total_items);
        $this->assertEquals(2 * 2100 + 3 * 980, (float) $order->total_price);
        $this->assertCount(2, $order->items);
        $this->assertSame('pending', $order->order_status);
        $this->assertSame('sham_cash', $order->payment->payment_method);
        $this->assertSame('pending', $order->payment->status);
        $this->assertEquals(7140, (float) $order->payment->amount);
        $this->assertSame('pending_assignment', $order->delivery->delivery_status);
        $this->assertSame('دمشق', $order->address->city);
        $this->assertTrue($order->address()->first()->is_default);

        $this->assertSame(98, $this->variant('HONEY-05-500')->stock_quantity);
        $this->assertSame(97, $this->variant('HIVE-BREAD-250')->stock_quantity);

        $this->assertStringContainsString('#' . $order->id, urldecode($response->json('order.whatsapp_url')));
    }

    public function test_duplicate_lines_are_merged(): void
    {
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);
        $user = $order->user;

        $response = $this->actingAs($user)->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x',
            'items' => [
                ['product_variant_id' => $this->variant('HONEY-01-250')->id, 'quantity' => 1],
                ['product_variant_id' => $this->variant('HONEY-01-250')->id, 'quantity' => 2],
            ],
        ])->assertCreated();

        $this->assertSame(1, Order::find($response->json('order.id'))->items()->count());
        $this->assertSame(3, (int) Order::find($response->json('order.id'))->total_items);
    }

    public function test_same_address_is_reused(): void
    {
        $user = $this->makeCustomer();
        $this->placeOrder($user, ['HONEY-05-500' => 1]);
        $this->placeOrder($user, ['HONEY-05-250' => 1]);

        $this->assertSame(1, Address::where('user_id', $user->id)->count());
    }

    public function test_saved_address_can_be_used_but_not_someone_elses(): void
    {
        $user = $this->makeCustomer();
        $address = $user->addresses()->create(['label' => 'المنزل', 'city' => 'حلب', 'street_address' => 'الفرقان', 'is_default' => true]);
        $other = $this->makeCustomer()->addresses()->create(['label' => 'x', 'city' => 'حمص', 'street_address' => 'y', 'is_default' => true]);
        $item = [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]];

        $id = $this->actingAs($user)->postJson('/orders', ['address_id' => $address->id, 'items' => $item])->assertCreated()->json('order.id');
        $this->assertSame($address->id, Order::find($id)->address_id);

        $this->actingAs($user)->postJson('/orders', ['address_id' => $other->id, 'items' => $item])
            ->assertStatus(422)->assertJsonFragment(['عنوان التوصيل غير صالح.']);
    }

    public function test_quantity_above_stock_is_rejected_with_available_amount(): void
    {
        $this->variant('HONEY-05-500')->update(['stock_quantity' => 10]);
        $this->actingAs($this->makeCustomer())->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x',
            'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 11]],
        ])->assertStatus(422)->assertJsonPath('errors.items.0', fn ($m) => str_contains($m, 'المتوفر: 10'));

        $this->assertSame(10, $this->variant('HONEY-05-500')->stock_quantity);
        $this->assertSame(0, Order::count());
    }

    public function test_a_normal_customer_cannot_reserve_the_whole_stock(): void
    {
        $order = fn ($user, int $quantity) => $this->actingAs($user)->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x',
            'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => $quantity]],
        ]);
        $user = $this->makeCustomer();
        $order($user, 31)->assertStatus(422)->assertJsonPath('errors.limit.0', fn ($m) => str_contains($m, 'أقصى كمية في الطلب الواحد 30 قطعة'));
        $order($user, 20)->assertCreated();
        // القطع التي تنتظر المراجعة تُحسب معها
        $order($user, 11)->assertStatus(422)->assertJsonPath('errors.limit.0', fn ($m) => str_contains($m, 'تنتظر المراجعة: 20'));
        $order($user, 31)->assertStatus(422)->assertJsonPath('errors.limit.0', fn ($m) => str_contains($m, 'أقصى كمية في الطلب الواحد'));
        $order($user, 10)->assertCreated();
        // بدأ التجهيز: يقدر يطلب من جديد (بعد دقيقة، لأن المسموح خمس محاولات بالدقيقة)
        Order::where('user_id', $user->id)->update(['order_status' => 'preparing']);
        $this->travel(61)->seconds();
        $order($user, 5)->assertCreated();

        // الحساب التجاري المعتمد بلا حد، والمنتظر للموافقة مثل الزبون العادي
        $order($this->makeBusiness('merchant', 'pending'), 31)->assertStatus(422);
        $order($this->makeBusiness('merchant'), 60)->assertCreated();
    }

    public function test_out_of_stock_and_unavailable_sizes_are_rejected(): void
    {
        $user = $this->makeCustomer();
        $this->variant('HONEY-05-250')->update(['stock_quantity' => 0]);

        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [
            ['product_variant_id' => $this->variant('HONEY-05-250')->id, 'quantity' => 1],
        ]])->assertStatus(422)->assertJsonPath('errors.items.0', fn ($m) => str_contains($m, 'نفدت كميته'));

        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [
            ['product_variant_id' => $this->variant('HONEY-05-30')->id, 'quantity' => 1],
        ]])->assertStatus(422)->assertJsonPath('errors.items.0', fn ($m) => str_contains($m, 'غير متوفر حالياً'));
    }

    public function test_invalid_requests_are_rejected(): void
    {
        $user = $this->makeCustomer();
        $valid = [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]];

        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => []])->assertStatus(422);
        $this->actingAs($user)->postJson('/orders', ['items' => $valid])->assertStatus(422)->assertJsonValidationErrors(['city_code', 'area', 'street_address']);
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'payment_method' => 'bitcoin', 'items' => $valid])
            ->assertStatus(422)->assertJsonValidationErrors('payment_method');
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [['product_variant_id' => 999999, 'quantity' => 1]]])
            ->assertStatus(422)->assertJsonPath('errors.items.0', fn ($m) => str_contains($m, 'لم يعد متوفراً'));
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [['product_variant_id' => $valid[0]['product_variant_id'], 'quantity' => 0]]])
            ->assertStatus(422);

        $this->assertSame(0, Order::count());
    }

    public function test_business_prices_apply_only_after_approval(): void
    {
        $approved = $this->placeOrder($this->makeBusiness('pharmacist', 'approved'), ['HONEY-05-500' => 1]);
        $pending = $this->placeOrder($this->makeBusiness('pharmacist', 'pending'), ['HONEY-05-500' => 1]);
        $merchant = $this->placeOrder($this->makeBusiness('merchant', 'approved'), ['HONEY-05-500' => 1]);

        $this->assertEquals(1890, (float) $approved->total_price);   // صيدلي معتمد: خصم 10%
        $this->assertEquals(2100, (float) $pending->total_price);    // بانتظار الاعتماد: سعر الأفراد
        $this->assertEquals(1785, (float) $merchant->total_price);   // تاجر معتمد: خصم 15%
    }

    public function test_non_json_order_redirects_to_whatsapp(): void
    {
        $this->actingAs($this->makeCustomer())->post('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x',
            'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]],
        ])->assertRedirectContains('https://wa.me/');
    }
}
