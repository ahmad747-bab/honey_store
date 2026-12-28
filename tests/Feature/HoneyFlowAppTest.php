<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Order;
use App\Models\User;
use App\Services\MobileApp\AppId;
use App\Services\Store\Contracts\OrderService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * روابط تطبيق HoneyFlow (/app/api): نفس شكل سيرفر التطبيق، من بيانات الموقع.
 * مع HONEYFLOW_SAMPLES=<مجلد> تُحفظ الردود لمطابقتها مع openapi.yaml تبع التطبيق.
 */
class HoneyFlowAppTest extends TestCase
{
    use StoreFixtures;

    private function signIn(User $user): void
    {
        $token = $this->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => 'secret-pass-1'])
            ->assertOk()->assertJsonPath('session.tokenType', 'Bearer')->json('session.accessToken');
        $this->app['auth']->forgetGuards();
        $this->withHeaders(['Authorization' => 'Bearer ' . $token]);
    }

    private function sample(string $schema, array $body): array
    {
        if ($dir = getenv('HONEYFLOW_SAMPLES')) {
            file_put_contents("{$dir}/{$schema}." . substr(md5(json_encode($body)), 0, 6) . '.json', json_encode($body, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION));
        }

        return $body;
    }

    private function newAddress(): array
    {
        return ['recipientName' => 'أم أحمد', 'phone' => '+963911222333', 'cityCode' => 'damascus', 'area' => 'المزة', 'street' => 'شارع الجلاء',
            'buildingApartment' => 'بناء 7', 'latitude' => 33.5, 'longitude' => 36.25, 'isDefault' => true];
    }

    public function test_sign_in_with_the_phone_number_as_the_screen_says(): void
    {
        $user = $this->makeCustomer(['phone' => '0944555666']);
        $try = fn (string $login, string $password = 'secret-pass-1') => $this->postJson('/app/api/auth/login', ['identifier' => $login, 'password' => $password]);
        foreach (['0944555666', '+963 944 555 666', '00963944555666', '٠٩٤٤٥٥٥٦٦٦', " {$user->email} "] as $login) {
            $try($login)->assertOk()->assertJsonPath('user.email', $user->email);
        }
        $try('0944555666', 'wrong')->assertUnauthorized();
        $try('0944555667')->assertUnauthorized();
        $try('944')->assertUnauthorized();
        $try('')->assertUnauthorized();

        // رقم واحد لحسابين: كلمة المرور تحدد صاحبها
        $other = $this->makeCustomer(['phone' => '0944555666', 'password' => 'other-pass-2']);
        $try('0944555666', 'other-pass-2')->assertOk()->assertJsonPath('user.email', $other->email);
        $try('0944 555 666')->assertOk()->assertJsonPath('user.email', $user->email);
    }

    public function test_full_journey_from_login_to_tracking(): void
    {
        $user = $this->makeCustomer();
        $this->sample('SessionResult', $this->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => 'secret-pass-1'])->json());
        $this->signIn($user);
        $this->sample('CurrentUserResult', $this->getJson('/app/api/auth/me')->assertOk()->json());
        $this->sample('AccountData', $this->getJson('/app/api/account')->assertOk()->json());

        $variant = $this->variant('HONEY-05-500');
        $productId = AppId::encode($variant->id);

        $this->sample('CartAddResult', $this->postJson('/app/api/cart/items', ['productId' => $productId, 'quantity' => 2])
            ->assertCreated()->assertJsonPath('action', 'added')->json());
        $this->sample('CartMutationResult', $this->patchJson('/app/api/cart/items', ['productId' => $productId, 'quantity' => 3])->assertOk()->json());
        $total = AppId::money($variant->base_price * 3);
        $cart = $this->sample('CartResult', $this->getJson('/app/api/cart')->assertOk()->json());
        $this->assertSame([3, $total, true], [$cart['itemCount'], $cart['totalSyp'], $cart['checkoutAvailable']]);

        $this->sample('CheckoutSummary', $this->getJson('/app/api/checkout')->assertOk()->assertJsonPath('blockers', ['NO_ADDRESS'])->json());
        $address = $this->sample('DeliveryAddress', $this->postJson('/app/api/addresses', $this->newAddress())->assertCreated()->json());
        $this->assertSame(['أم أحمد', '+963911222333', 'بناء 7'], [$address['recipientName'], $address['phone'], $address['details']]);
        $this->sample('DeliveryAddress', $this->patchJson("/app/api/addresses/{$address['id']}", ['area' => 'كفرسوسة'])->assertOk()
            ->assertJsonPath('street', 'شارع الجلاء')->json());
        // The map location is optional: it can be set, stays when another field changes, and can be removed.
        $this->patchJson("/app/api/addresses/{$address['id']}", ['latitude' => 33.51, 'longitude' => 36.29])->assertOk()->assertJsonPath('latitude', 33.51);
        $this->patchJson("/app/api/addresses/{$address['id']}", ['area' => 'كفرسوسة'])->assertOk()->assertJsonPath('latitude', 33.51);
        $this->patchJson("/app/api/addresses/{$address['id']}", ['latitude' => null, 'longitude' => null])->assertOk()->assertJsonPath('latitude', null);
        $this->sample('DeliveryAddressList', $this->getJson('/app/api/addresses')->assertOk()->json());
        $this->sample('CheckoutSummary', $this->getJson('/app/api/checkout')->assertOk()->assertJsonPath('checkoutAvailable', true)
            ->assertJsonPath('deliveryMethods.0.feeSyp', null)->assertJsonPath('cart.items.0.originalPriceSyp', null)->json());

        $body = ['addressId' => $address['id'], 'deliveryMethodCode' => 'store_delivery', 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => 'k-1'];
        $order = $this->sample('OrderDetails', $this->postJson('/app/api/orders', $body)->assertCreated()->json());
        $this->postJson('/app/api/orders', $body)->assertCreated()->assertJsonPath('id', $order['id']);
        $this->assertSame(1, Order::where('user_id', $user->id)->count());
        $this->assertSame($total, $order['totalSyp']);
        $this->getJson('/app/api/cart')->assertJsonPath('itemCount', 0);
        $this->postJson('/app/api/cart/items', ['productId' => $productId, 'quantity' => 1])->assertCreated();
        $this->sample('OrderDetails', $this->postJson('/app/api/orders', ['paymentMethodCode' => 'sham_cash', 'idempotencyKey' => 'k-2'] + $body)
            ->assertCreated()->assertJsonPath('paymentMethodCode', 'sham_cash')->assertJsonPath('paymentConfirmedAt', null)->json());
        $id = AppId::decode($order['id']);

        // نفس الطلب في "طلباتي" بالموقع، وتغيير الحالة يصل للتطبيق
        $this->sample('MyOrders', $this->getJson('/app/api/orders')->assertOk()->assertJsonPath('orders.1.reference', "#{$id}")->json());
        $track = fn () => $this->sample('OrderTrackingSnapshot', $this->getJson("/app/api/orders/{$order['id']}/tracking")->assertOk()->json());
        $this->assertNull($track()['assignment']);
        foreach (['preparing' => 'preparing', 'out_for_delivery' => 'out_for_delivery', 'delivered' => 'delivered'] as $ours => $theirs) {
            app(OrderService::class)->setStatus($id, $ours);
            $this->assertSame($theirs, $track()['assignment']['status']);
        }
        $this->sample('OrderDetails', $this->getJson("/app/api/orders/{$order['id']}")->assertOk()->assertJsonPath('status', 'fulfilled')->assertJsonPath('paymentStatus', 'paid')->json());
        $this->postJson("/app/api/orders/{$order['id']}/cancel")->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE');

        $this->withoutHeader('Authorization')->actingAs($user, 'web')->get('/account/orders')->assertOk()->assertSee((string) $id);
    }

    public function test_sign_up_in_the_app_opens_the_account_without_a_code(): void
    {
        foreach (['customer' => 'active', 'merchant' => 'pending_approval', 'pharmacist' => 'pending_approval'] as $type => $status) {
            $done = $this->sample('RegistrationResult', $this->postJson('/app/api/auth/register', ['fullName' => 'رنا الخطيب', 'email' => "{$type}-app@test.local", 'phone' => '0944555666', 'password' => 'secret-pass-1', 'accountType' => $type])
                ->assertCreated()->assertJsonPath('verification', null)->assertJsonPath('user.status', $status)->json());
            $this->assertSame($type !== 'customer', $done['user']['businessFileNeeded']);
            $this->app['auth']->forgetGuards();
            $this->withToken($done['session']['accessToken'])->getJson('/app/api/auth/me')->assertOk()->assertJsonPath('user.email', "{$type}-app@test.local");
            $this->postJson('/app/api/auth/verification/resend', ['contact' => "{$type}-app@test.local", 'channel' => 'email', 'purpose' => 'registration'])->assertStatus(202)->assertJsonPath('verification', null);
        }
    }

    public function test_customer_signs_up_in_the_app_and_uses_the_same_account_on_the_site(): void
    {
        config(['store.auth_codes.show_dev_code' => true, 'store.auth_codes.enabled' => true]);
        $form = ['fullName' => 'ليلى أحمد الخطيب', 'email' => 'Laila-App@test.local', 'phone' => '+963944555666', 'password' => 'secret-pass-1',
            'city' => 'دمشق', 'accountType' => 'customer', 'acceptedTerms' => true];
        $contact = ['contact' => 'laila-app@test.local', 'channel' => 'email', 'purpose' => 'registration'];

        $first = $this->sample('RegistrationResult', $this->postJson('/app/api/auth/register', $form)->assertCreated()->assertJsonPath('session', null)->json());
        $this->assertSame(['ليلى أحمد الخطيب', 'customer', '+963944555666'], [$first['user']['fullName'], $first['user']['accountType'], $first['user']['phone']]);
        $this->postJson('/app/api/auth/register', $form)->assertStatus(409)->assertJsonPath('code', 'EMAIL_ALREADY_REGISTERED');

        // رمز جديد كل دقيقة فقط
        $this->postJson('/app/api/auth/verification/resend', $contact)->assertStatus(429)->assertJsonPath('code', 'RATE_LIMITED');
        $this->travel(61)->seconds();
        $code = $this->sample('VerificationResult', $this->postJson('/app/api/auth/verification/resend', $contact)->assertStatus(202)->json())['verification']['developmentCode'];
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $wrong = $code === '111111' ? '222222' : '111111';
        $this->postJson('/app/api/auth/verification/verify', $contact + ['code' => $wrong])->assertStatus(400)->assertJsonPath('code', 'INVALID_VERIFICATION_CODE');
        $done = $this->sample('VerificationOutcome', $this->postJson('/app/api/auth/verification/verify', $contact + ['code' => $code])->assertOk()->json());
        $this->withToken($done['session']['accessToken'])->getJson('/app/api/auth/me')->assertOk()->assertJsonPath('user.email', 'laila-app@test.local');

        // نفس الحساب يدخل من صفحة الموقع
        $user = User::where('email', 'laila-app@test.local')->sole();
        $this->assertSame(['ليلى', 'أحمد الخطيب', '0944555666'], [$user->first_name, $user->last_name, $user->phone]);
        $this->assertNotNull(app(\App\Services\Store\Contracts\AuthService::class)->verifyCredentials('laila-app@test.local', 'secret-pass-1'));
    }

    public function test_sign_up_code_never_opens_an_existing_account_and_errors_are_clear(): void
    {
        config(['store.auth_codes.show_dev_code' => true]);
        $old = $this->makeCustomer(['email_verified_at' => null]);
        $contact = ['contact' => $old->email, 'channel' => 'email', 'purpose' => 'registration'];
        $this->postJson('/app/api/auth/verification/resend', $contact)->assertStatus(202)->assertJsonPath('verification', null);
        $this->postJson('/app/api/auth/verification/verify', $contact + ['code' => '123456'])->assertStatus(410)->assertJsonPath('code', 'VERIFICATION_CODE_EXPIRED');

        $form = ['fullName' => 'زبون', 'email' => 'new-app@test.local', 'phone' => '0944555666', 'password' => 'secret-pass-1', 'accountType' => 'customer'];
        foreach (['INVALID_FULL_NAME' => ['fullName' => 'ز'], 'INVALID_EMAIL' => ['email' => 'x'], 'INVALID_PHONE' => ['phone' => '+4915112345678'], 'INVALID_PASSWORD' => ['password' => '123']] as $expected => $bad) {
            $this->postJson('/app/api/auth/register', $bad + $form)->assertStatus(400)->assertJsonPath('code', $expected);
        }
        $this->postJson('/app/api/auth/register', ['accountType' => 'admin'] + $form)->assertForbidden();
        $this->assertFalse(User::where('email', 'new-app@test.local')->exists());
        $this->postJson('/app/api/auth/register', $form)->assertCreated()->assertJsonPath('user.fullName', 'زبون');
    }

    public function test_one_card_per_product_with_sizes_offers_and_trade_prices(): void
    {
        $variant = $this->variant('HONEY-05-500');
        Offer::create(['product_id' => $variant->product_id, 'discount_type' => Offer::PERCENT, 'discount_value' => 20, 'title_ar' => 'عروض آخر السنة',
            'starts_at' => now()->subHour(), 'ends_at' => now()->addDays(3), 'is_active' => true]);
        $url = '/app/api/products/sidr-honey--' . $variant->id;
        $price = \App\Models\ProductVariant::roundPrice((float) $variant->base_price, $variant->base_price * .8);

        $guest = $this->sample('ProductDetailResult', $this->getJson($url)->assertOk()->json())['product'];
        $this->assertEquals($price, $guest['retailPrice']);
        $this->assertArrayNotHasKey('professionalPrice', $guest);
        $this->assertSame(20, $guest['offer']['percent']);
        $this->assertStringNotContainsString('خصم', $guest['descriptionAr']);
        $line = $this->postJson('/app/api/cart/preview', ['items' => [['productId' => $guest['id'], 'quantity' => 2]]])->assertOk()->json('items.0');
        $this->assertEquals([$variant->base_price, $price], [$line['originalPriceSyp'], $line['unitPriceSyp']]);

        $this->sample('ProductCategoriesResult', $this->getJson('/app/api/categories')->assertOk()->json());
        $this->sample('ProductFilterOptionsResult', $this->getJson('/app/api/filter-options')->assertOk()->json());
        $page = $this->sample('ProductPageResult', $this->getJson('/app/api/products?category=honey&limit=5&q=' . urlencode('السدر'))->assertOk()->json());
        $this->assertSame(['عسل السدر'], array_column($page['items'], 'nameAr'));
        $family = $this->sample('ProductFamilyDetailResult', $this->getJson('/app/api/product-families/sidr-honey')->assertOk()->json())['family'];
        $this->assertSame([1, 500, 250], array_column($family['variants'], 'weight'));
        $this->assertContains($guest['id'], array_column($family['variants'], 'id'));
        $this->getJson('/app/api/product-families/nope')->assertNotFound();
        $half = $this->getJson('/app/api/products?q=' . urlencode('السدر') . '&weight=500&weightUnit=g')->json('items');
        $this->assertSame([$guest['id']], array_column($half, 'id'));
        $this->assertNull($this->sample('ProductFamilyDetailResult', $this->getJson('/app/api/product-families/bee-joint-cream')->json())['family']['variants'][0]['weight']);
        $all = $this->getJson('/app/api/products?limit=100')->json();
        $next = $this->getJson('/app/api/products?limit=20&cursor=20')->json();
        $this->assertSame($all['items'][20]['id'], $next['items'][0]['id']);
        $families = array_column(array_column($all['items'], 'family'), 'slug');
        $this->assertSame([$all['totalCount'], count($families)], [count(array_unique($families)), $all['totalCount']]);

        $this->signIn($this->makeBusiness('pharmacist', 'approved'));
        $trade = $this->sample('ProductDetailResult', $this->getJson($url)->json())['product'];
        $this->assertEquals($price, $trade['professionalPrice']); // العرض أوفر من سعره التجاري
        $this->assertEquals($variant->base_price, $trade['retailPrice']);
        $this->getJson('/app/api/auth/me')->assertJsonPath('user.accountType', 'pharmacist')->assertJsonPath('user.professionalAccess', true);
    }

    public function test_guest_cart_is_priced_and_moves_to_the_account_once(): void
    {
        $id = AppId::encode($this->variant('HONEY-05-500')->id);
        $items = [['productId' => $id, 'quantity' => 2, 'priceSnapshotSyp' => '1.00']];

        $this->sample('CartResult', $this->postJson('/app/api/cart/preview', ['items' => $items])->assertOk()->assertJsonPath('items.0.priceChanged', true)->json());

        $this->signIn($this->makeCustomer());
        foreach ([1, 2] as $try) {
            $this->postJson('/app/api/cart/merge', ['items' => $items, 'mergeId' => 'm-1'])->assertOk()->assertJsonPath('itemCount', 2);
        }
        $this->deleteJson("/app/api/cart/items?productId={$id}")->assertNoContent();
        $this->getJson('/app/api/cart')->assertJsonPath('items', []);
    }

    public function test_errors_use_the_codes_the_app_translates(): void
    {
        $this->postJson('/app/api/auth/login', ['identifier' => 'x@y.z', 'password' => 'no'])->assertUnauthorized()->assertJsonPath('code', 'INVALID_CREDENTIALS');
        $this->getJson('/app/api/cart')->assertUnauthorized()->assertJsonPath('code', 'UNAUTHENTICATED');
        $this->getJson('/app/api/quotations')->assertNotFound()->assertJsonPath('code', 'ENDPOINT_NOT_FOUND');

        $owner = $this->makeCustomer();
        $order = $this->placeOrder($owner, ['HONEY-05-500' => 1]);
        $this->app['auth']->forgetGuards();
        $this->signIn($this->makeCustomer());
        $this->getJson('/app/api/orders/' . AppId::encode($order->id))->assertNotFound();
        $this->postJson('/app/api/addresses', ['cityCode' => 'paris'] + $this->newAddress())->assertStatus(422)->assertJsonPath('code', 'INVALID_ADDRESS_CITY');
        $stock = $this->variant('HONEY-05-500')->stock_quantity;
        $this->postJson('/app/api/cart/items', ['productId' => AppId::encode($this->variant('HONEY-05-500')->id), 'quantity' => $stock + 1])
            ->assertStatus(409)->assertJsonPath('code', 'INSUFFICIENT_STOCK');
        $liked = [AppId::encode($this->variant('HONEY-05-500')->id), AppId::encode($this->variant('HONEY-06-500')->id)];
        foreach ($liked as $id) {
            $this->postJson('/app/api/wishlist/items', ['productId' => $id])->assertOk();
        }
        $this->assertSame(array_reverse($liked), $this->getJson('/app/api/wishlist')->json('products.*.id'));
        foreach (['WishlistResult' => '/wishlist', 'AccountNotifications' => '/account/notifications', 'RecentSearchesResult' => '/search/recent'] as $schema => $path) {
            $this->sample($schema, $this->getJson('/app/api' . $path)->assertOk()->json());
        }
    }
}
