<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Offer;
use App\Models\Order;
use App\Models\User;
use App\Services\Store\Contracts\OrderService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * API تطبيق الموبايل: الدخول بالتوكن، المنتجات بأسعار الحساب والعروض،
 * الطلب وقائمة الطلبات مع التتبع، وتغيير الحالة من التيرمنال.
 */
class MobileApiTest extends TestCase
{
    use StoreFixtures;

    private function tokenFor(User $user): string
    {
        $token = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1'])
            ->assertOk()
            ->json('token');

        $this->app['auth']->forgetGuards(); // كل طلب بعده يُصادَق بالتوكن فقط

        return $token;
    }

    private function api(string $token): static
    {
        return $this->withHeaders(['Authorization' => 'Bearer ' . $token]);
    }

    private function newAddress(): array
    {
        return ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'شارع الجلاء - بناء 7', 'latitude' => 33.5, 'longitude' => 36.25];
    }

    public function test_login_returns_a_token_and_the_account(): void
    {
        $user = $this->makeBusiness('pharmacist', 'approved');

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('tokenType', 'Bearer')
            ->assertJsonPath('user.email', $user->email)
            ->assertJsonPath('user.business.type', 'pharmacist')
            ->assertJsonPath('user.business.status', 'approved')
            ->assertJsonPath('user.business.discountPercent', 10)
            ->assertJson(fn ($json) => $json->whereType('token', 'string')->etc());
    }

    public function test_login_errors_follow_accept_language(): void
    {
        $user = $this->makeCustomer();

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'wrong'], ['Accept-Language' => 'ar'])
            ->assertStatus(401)->assertJsonPath('message', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'wrong'], ['Accept-Language' => 'en-US,en;q=0.9'])
            ->assertStatus(401)->assertJsonPath('message', 'Incorrect email or password.');

        $this->postJson('/api/login', ['email' => 'not-an-email'])->assertStatus(422)->assertJsonValidationErrors(['email', 'password']);

        $user->update(['is_active' => false]);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secret-pass-1'])->assertStatus(403);
    }

    public function test_protected_routes_need_a_token(): void
    {
        $this->getJson('/api/me', ['Accept-Language' => 'ar'])->assertStatus(401)->assertJsonPath('message', 'يرجى تسجيل الدخول أولاً.');
        $this->getJson('/api/orders', ['Accept-Language' => 'en'])->assertStatus(401)->assertJsonPath('message', 'Please log in first.');
        $this->postJson('/api/orders', [])->assertStatus(401);
    }

    public function test_me_returns_profile_and_saved_addresses(): void
    {
        $user = $this->makeCustomer();
        Address::create(['user_id' => $user->id, 'label' => 'المنزل', 'city_code' => 'damascus', 'city' => 'دمشق', 'area' => 'المزة', 'street_address' => 'شارع 1', 'is_default' => true]);

        $this->api($this->tokenFor($user))->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('user.business', null)
            ->assertJsonPath('addresses.0.cityCode', 'damascus')
            ->assertJsonPath('addresses.0.isDefault', true);
    }

    public function test_products_show_sizes_prices_and_offers_per_account(): void
    {
        $guest = $this->getJson('/api/products')->assertOk();
        $this->assertContains('honey', array_column($guest->json('products'), 'category'));
        $this->assertContains('hive-products', array_column($guest->json('products'), 'category'));

        $v500 = $this->variant('HONEY-01-500');
        $base = (float) $v500->base_price;
        $find = fn ($response) => collect($response->json('products'))->flatMap(fn ($p) => $p['variants'])->firstWhere('id', $v500->id);

        $this->assertSame('base', $find($guest)['priceSource']);
        $this->assertEquals($base, $find($guest)['price']);

        // صيدلي معتمد: سعره التجاري
        $pharmacist = $this->api($this->tokenFor($this->makeBusiness('pharmacist', 'approved')))->getJson('/api/products?category=honey')->assertOk();
        $this->assertSame('business', $find($pharmacist)['priceSource']);
        $this->assertEquals(round($base * 0.9 / 5) * 5, $find($pharmacist)['price']);

        // عرض 20% يظهر للزائر
        Offer::create(['product_id' => $v500->product_id, 'discount_type' => 'percent', 'discount_value' => 20, 'starts_at' => now()->subHour(), 'is_active' => true]);
        $this->app['auth']->forgetGuards();
        $withOffer = $this->withHeaders(['Authorization' => ''])->getJson('/api/products?category=honey')->assertOk();
        $this->assertSame('offer', $find($withOffer)['priceSource']);
        $this->assertSame(20, $find($withOffer)['offer']['percent']);

        $this->getJson('/api/products?category=shoes')->assertStatus(422);
    }

    public function test_order_from_the_app_appears_in_my_orders_on_both_sides(): void
    {
        $user = $this->makeCustomer();
        $token = $this->tokenFor($user);
        $v500 = $this->variant('HONEY-01-500');
        $stock = $v500->stock_quantity;

        $order = $this->api($token)->postJson('/api/orders', $this->newAddress() + [
            'delivery_notes' => 'اتصل قبل الوصول',
            'items'          => [['product_variant_id' => $v500->id, 'quantity' => 2]],
        ])->assertCreated()->json('order');

        $this->assertSame($stock - 2, $v500->fresh()->stock_quantity);

        // في التطبيق
        $this->api($token)->getJson('/api/orders')
            ->assertOk()
            ->assertJsonPath('orders.0.id', $order['id'])
            ->assertJsonPath('orders.0.status', 'pending')
            ->assertJsonPath('orders.0.deliveryNotes', 'اتصل قبل الوصول')
            ->assertJsonPath('total', 1)
            ->assertJson(fn ($json) => $json->has('orders.0.events.pending')->has('statuses.out_for_delivery')->etc());

        // وفي صفحة "طلباتي" بالموقع
        $this->app['auth']->forgetGuards();
        $this->actingAs($user)->get('/account/orders')->assertOk()->assertSee('#' . $order['id']);

        // الطلب الثاني بالعنوان المحفوظ (بدون إعادة كتابته)
        $this->app['auth']->forgetGuards();
        $this->api($token)->postJson('/api/orders', [
            'address_id' => $order['address']['id'],
            'items'      => [['product_variant_id' => $v500->id, 'quantity' => 1]],
        ])->assertCreated();
    }

    public function test_order_validation_and_ownership(): void
    {
        $token = $this->tokenFor($this->makeCustomer());
        $someoneElse = $this->makeCustomer();
        $foreignAddress = Address::create(['user_id' => $someoneElse->id, 'label' => 'x', 'city_code' => 'damascus', 'city' => 'دمشق', 'area' => 'x', 'street_address' => 'x']);
        $item = [['product_variant_id' => $this->variant('HONEY-01-500')->id, 'quantity' => 1]];

        $this->api($token)->postJson('/api/orders', $this->newAddress() + ['items' => []])
            ->assertStatus(422)->assertJsonValidationErrors('items');
        $this->api($token)->postJson('/api/orders', ['items' => $item])
            ->assertStatus(422)->assertJsonValidationErrors(['city_code', 'area', 'street_address']);
        $this->api($token)->postJson('/api/orders', ['address_id' => $foreignAddress->id, 'items' => $item])
            ->assertStatus(422)->assertJsonValidationErrors('address_id');

        // لا يرى طلبات غيره
        $this->placeOrder($someoneElse, ['HONEY-01-500' => 1]);
        $this->app['auth']->forgetGuards();
        $this->api($token)->getJson('/api/orders')->assertOk()->assertJsonPath('total', 0);
    }

    public function test_logout_revokes_the_token(): void
    {
        $token = $this->tokenFor($this->makeCustomer());

        $this->api($token)->postJson('/api/logout')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->api($token)->getJson('/api/me')->assertStatus(401);
    }

    public function test_status_changes_move_tracking_delivery_and_payment(): void
    {
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-01-500' => 2]);
        $service = app(OrderService::class);

        $this->assertSame(OrderService::STATUS_UPDATED, $service->setStatus($order->id, 'preparing'));
        $this->assertSame(OrderService::STATUS_UPDATED, $service->setStatus($order->id, 'out_for_delivery'));
        $this->assertSame('on_the_way', $order->delivery()->value('delivery_status'));
        $this->assertNotNull($order->delivery()->value('assigned_at'));

        $this->assertSame(OrderService::STATUS_UPDATED, $service->setStatus($order->id, 'delivered'));
        $this->assertSame('delivered', $order->delivery()->value('delivery_status'));
        $this->assertSame('paid', $order->payment()->value('status'));
        $this->assertEqualsCanonicalizing(['pending', 'preparing', 'out_for_delivery', 'delivered'], $order->events()->pluck('status')->all());

        $this->assertSame(OrderService::STATUS_LOCKED, $service->setStatus($order->id, 'cancelled'));
        $this->assertSame(OrderService::STATUS_INVALID, $service->setStatus($order->id, 'pending'));
        $this->assertSame(OrderService::STATUS_INVALID, $service->setStatus($order->id, 'confirmed'));   // مرحلة انحذفت
        $this->assertSame(OrderService::NOT_FOUND, $service->setStatus(999999, 'preparing'));
    }

    public function test_cancel_from_store_returns_stock_and_command_works(): void
    {
        $variant = $this->variant('HONEY-01-500');
        $stock = $variant->stock_quantity;
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-01-500' => 3]);

        $this->artisan('store:order-status')->assertSuccessful();
        $this->artisan('store:order-status', ['order' => $order->id, 'status' => 'preparing'])->assertSuccessful();
        $this->artisan('store:order-status', ['order' => $order->id, 'status' => 'cancelled'])->assertSuccessful();

        $this->assertSame('cancelled', Order::find($order->id)->order_status);
        $this->assertSame($stock, $variant->fresh()->stock_quantity);

        $this->artisan('store:order-status', ['order' => $order->id, 'status' => 'delivered'])->assertFailed();
        $this->artisan('store:order-status', ['order' => $order->id, 'status' => 'flying'])->assertFailed();
    }
}
