<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Order;
use App\Models\Supplier;
use App\Services\Store\DeliveryFees;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** رسوم التوصيل من اللوحة حتى الزبون والمندوب والأدمن، بالموقع والتطبيق بنفس الأرقام */
class DeliveryFeesTest extends TestCase
{
    use StoreFixtures;

    private function fees(array $fees): void
    {
        app(DeliveryFees::class)->save($fees);
    }

    private function body(array $extra = [], string $city = 'homs'): array
    {
        return ['city_code' => $city, 'area' => 'المركز', 'street_address' => 'شارع 1', 'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]]] + $extra;
    }

    private function appCart($user): void
    {
        $this->postJson('/app/api/cart/items', ['productId' => \App\Services\MobileApp\AppId::encode($this->variant('HONEY-05-500')->id), 'quantity' => 1])->assertCreated();
    }

    public function test_admin_sets_the_fees_and_only_admin(): void
    {
        $this->actingAs($this->makeCustomer())->get('/admin/couriers/fees')->assertForbidden();
        $admin = $this->makeAdmin();
        $this->actingAs($admin)->get('/admin/couriers/fees')->assertOk()->assertSee('رسوم كل محافظة');
        $this->post('/admin/couriers/fees', ['fees' => ['damascus' => '٢٥٠', 'homs' => '0', 'aleppo' => '', 'nowhere' => '5']])->assertSessionHasNoErrors();

        $all = app(DeliveryFees::class)->all();
        $this->assertSame([250.0, 0.0, null], [$all['damascus'], $all['homs'], $all['aleppo']]);
        $this->assertCount(count(config('store.cities')), $all);
        foreach (['-5', '1.5', 'abc', ['x']] as $bad) {
            $this->post('/admin/couriers/fees', ['fees' => ['damascus' => $bad]])->assertSessionHasErrors();
        }
        $this->assertSame(250.0, app(DeliveryFees::class)->of('damascus'));
    }

    public function test_fee_is_part_of_the_order_everywhere(): void
    {
        $this->fees(['homs' => 400]);
        $user = $this->makeCustomer();
        $price = (float) $this->variant('HONEY-05-500')->pricing($user, 1)['price'];
        $response = $this->actingAs($user)->postJson('/orders', $this->body())->assertCreated()
            ->assertJsonPath('order.delivery_fee', 400)->assertJsonPath('order.total_price', fn ($t) => (float) $t === $price + 400);
        $this->assertStringContainsString('التوصيل: 400', rawurldecode($response->json('order.whatsapp_url')));

        $order = Order::with('payment')->findOrFail($response->json('order.id'));
        $this->assertSame($price + 400, (float) $order->payment->amount);
        $this->assertSame($price + 400, \App\Services\Delivery\CourierPortal::due($order));   // المندوب يقبضها
        $this->get('/account/orders')->assertOk()->assertSee('رسوم التوصيل');

        $admin = $this->makeAdmin();
        $this->actingAs($admin)->get("/admin/orders/{$order->id}/invoice")->assertOk()->assertSee('التوصيل')->assertSee('400');

        // السعر تغيّر من اللوحة: الطلب القديم على رسومه
        $this->fees(['homs' => 900]);
        $this->assertSame(400.0, $order->fresh()->delivery_fee);
    }

    public function test_city_without_a_fee_and_free_delivery(): void
    {
        $this->fees(['homs' => 0]);
        $user = $this->makeCustomer();
        $this->actingAs($user)->postJson('/orders', $this->body())->assertCreated()->assertJsonPath('order.delivery_fee', 0);
        $this->postJson('/orders', $this->body([], 'aleppo'))->assertCreated()->assertJsonPath('order.delivery_fee', null);
    }

    public function test_sales_do_not_count_the_delivery_fee(): void
    {
        $this->fees(['homs' => 400]);
        $user = $this->makeCustomer();
        $before = app(\App\Services\Admin\AdminBoard::class)->home()['today']['sales'];
        $id = $this->actingAs($user)->postJson('/orders', $this->body())->json('order.id');
        $order = Order::find($id);
        $this->assertEqualsWithDelta((float) $order->total_price - 400, app(\App\Services\Admin\AdminBoard::class)->home()['today']['sales'] - $before, 0.01);
    }

    public function test_app_shows_the_fee_of_the_chosen_address_and_orders_the_same_total(): void
    {
        $this->fees(['homs' => 400, 'damascus' => 250]);
        $user = $this->makeCustomer();
        $address = fn (string $city, bool $default) => Address::create(['user_id' => $user->id, 'label' => $city, 'city' => config("store.cities.{$city}.ar"), 'city_code' => $city, 'area' => 'x', 'street_address' => 'y', 'is_default' => $default]);
        [$home, $far] = [$address('damascus', true), $address('homs', false)];
        $this->actingAs($user, 'sanctum');
        $this->appCart($user);
        $id = fn (Address $a) => \App\Services\MobileApp\AppId::encode($a->id);

        $this->getJson('/app/api/checkout')->assertOk()->assertJsonPath('deliveryMethods.0.feeSyp', '250.00');
        $summary = $this->getJson('/app/api/checkout?addressId=' . $id($far))->assertOk()->assertJsonPath('deliveryMethods.0.feeSyp', '400.00')->json();
        $seen = $summary['deliveryMethods'][0]['estimatedTotalSyp'];
        $this->assertSame((float) $summary['cart']['totalSyp'] + 400, (float) $seen);

        $order = ['addressId' => $id($far), 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => 'fee-test-key-1', 'acceptPriceChanges' => false];
        // الرسوم تغيّرت بين العرض والتأكيد
        $this->postJson('/app/api/orders', $order + ['expectedTotalSyp' => (string) ((float) $seen - 100)])->assertStatus(409)->assertJsonPath('code', 'PRICE_CHANGED');
        $this->postJson('/app/api/orders', $order + ['expectedTotalSyp' => $seen])->assertCreated()
            ->assertJsonPath('totalSyp', $seen)->assertJsonPath('deliveryFeeSyp', '400.00')->assertJsonPath('deliveryFeeKnown', true)->assertJsonPath('subtotalSyp', $summary['cart']['subtotalSyp']);
        // تطبيق قديم لا يرسل المجموع: يطلب عادي
        $this->appCart($user);
        $this->postJson('/app/api/orders', ['idempotencyKey' => 'fee-test-key-2'] + $order)->assertCreated();
    }

    public function test_old_address_without_a_governorate_still_orders_from_the_app(): void
    {
        $this->fees(['damascus' => 250]);
        $user = $this->makeCustomer();
        $old = Address::create(['user_id' => $user->id, 'label' => 'قديم', 'city' => 'دمشق', 'city_code' => null, 'area' => 'x', 'street_address' => 'y', 'is_default' => true]);
        $this->actingAs($user, 'sanctum');
        $this->appCart($user);
        $seen = $this->getJson('/app/api/checkout')->assertJsonPath('deliveryMethods.0.feeSyp', null)->json('deliveryMethods.0.estimatedTotalSyp');
        $this->postJson('/app/api/orders', ['addressId' => \App\Services\MobileApp\AppId::encode($old->id), 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => 'old-address-key', 'expectedTotalSyp' => $seen])
            ->assertCreated()->assertJsonPath('deliveryFeeKnown', false);
    }

    public function test_correcting_the_governorate_moves_the_fee_until_it_is_paid(): void
    {
        $this->fees(['homs' => 400, 'aleppo' => 500, 'damascus' => 250]);
        $user = $this->makeCustomer();
        $order = Order::find($this->actingAs($user)->postJson('/orders', $this->body(['payment_method' => 'sham_cash']))->json('order.id'));
        $goods = (float) $order->total_price - 400;
        $address = Address::find($order->address_id);
        $address->update(['city_code' => 'aleppo', 'city' => 'حلب']);
        $order->refresh();
        $this->assertSame([500.0, $goods + 500, $goods + 500], [$order->delivery_fee, (float) $order->total_price, (float) $order->payment->amount]);

        $this->post("/account/orders/{$order->id}/pay", ['number' => 'TX-1']);
        $address->update(['city_code' => 'damascus', 'city' => 'دمشق']);
        $this->assertSame([500.0, $goods + 500], [$order->fresh()->delivery_fee, (float) $order->fresh()->total_price]);
        $this->assertSame('damascus', $order->fresh()->address->city_code);
    }

    public function test_site_asks_when_the_price_changed(): void
    {
        $user = $this->makeCustomer();
        $variant = $this->variant('HONEY-05-500');
        $seen = (float) $variant->pricing($user, 1)['price'];
        $variant->update(['base_price' => (float) $variant->base_price * 2]);
        $count = Order::count();
        $change = $this->actingAs($user)->postJson('/orders', $this->body(['expected_total' => $seen]))->assertStatus(409)->assertJsonPath('code', 'PRICE_CHANGED')->json();
        $this->assertSame($count, Order::count());
        $this->assertSame(100, $variant->fresh()->stock_quantity);
        $this->assertEquals($change['total'], $change['prices'][$variant->id]['price']);
        $this->postJson('/orders', $this->body(['expected_total' => $change['total']]))->assertCreated();
    }

    public function test_same_order_sent_twice_from_the_site_is_one_order(): void
    {
        $user = $this->makeCustomer();
        $send = fn (string $key) => $this->actingAs($user)->postJson('/orders', $this->body(['request_key' => $key]))->assertCreated()->json('order.id');
        $first = $send('try-1');
        $this->assertSame($first, $send('try-1'));
        $this->assertSame(1, $user->orders()->count());
        $this->assertNotSame($first, $send('try-2'));
        // رقم زبون ثاني لا يفتح طلب الأول
        $other = $this->makeCustomer();
        $this->assertNotSame($first, $this->actingAs($other)->postJson('/orders', $this->body(['request_key' => 'try-1']))->json('order.id'));
    }

    public function test_stopped_customer_and_supplier_are_really_stopped(): void
    {
        $user = $this->makeCustomer();
        $token = $user->createToken('honeyflow-app')->plainTextToken;
        $this->withToken($token)->getJson('/app/api/auth/me')->assertOk();
        $user->update(['is_active' => false]);
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/app/api/auth/me')->assertUnauthorized();
        $this->flushHeaders()->actingAs($user->fresh())->postJson('/orders', $this->body())->assertUnauthorized();
        $this->assertSame(0, $user->orders()->count());
        $this->actingAs($user->fresh())->get('/account/orders')->assertRedirect(route('auth.access'));
        $this->assertGuest('web');

        $supplier = Supplier::create(['name' => 'منحل', 'phone' => '0911111111', 'is_active' => true]);
        $this->get("/supplier/{$supplier->token}")->assertOk();
        $supplier->update(['is_active' => false]);
        $this->get("/supplier/{$supplier->token}")->assertNotFound();
        $this->post("/supplier/{$supplier->token}/price", ['size' => $this->variant('HONEY-05-500')->id, 'price' => 5])->assertNotFound();
    }

    public function test_new_accounts_on_a_phone_do_not_lock_its_owner_out(): void
    {
        $owner = $this->makeCustomer(['phone' => '0933222111']);
        for ($i = 0; $i < 6; $i++) {
            $this->makeCustomer(['phone' => '0933222111', 'password' => 'other-pass-1']);
        }
        $this->postJson('/app/api/auth/login', ['identifier' => '0933222111', 'password' => 'secret-pass-1'])->assertOk()
            ->assertJsonPath('user.id', \App\Services\MobileApp\AppId::encode($owner->id));
    }

    public function test_courier_and_admin_keep_their_role(): void
    {
        foreach (['courier', 'admin'] as $role) {
            $user = $this->makeCustomer(['role' => $role]);
            $this->actingAs($user, 'sanctum')->postJson('/app/api/account/professional-application', [
                'accountType' => 'merchant', 'fullName' => 'فلان الفلاني', 'email' => $user->email, 'phone' => $user->phone, 'businessName' => 'محل', 'referenceNumber' => '123456', 'city' => 'damascus', 'detailedAddress' => 'شارع طويل هنا',
            ])->assertForbidden()->assertJsonPath('code', 'STAFF_ACCOUNT');
            $this->assertSame($role, $user->fresh()->role);
            $this->assertNull($user->fresh()->businessProfile);
        }
    }
}
