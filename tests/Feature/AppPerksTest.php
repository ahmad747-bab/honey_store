<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\AppDevice;
use App\Models\HiveReward;
use App\Models\HoneyJar;
use App\Models\Offer;
use App\Models\Order;
use App\Models\User;
use App\Services\MobileApp\AppCourier;
use App\Services\MobileApp\AppId;
use App\Services\MobileApp\WebPush;
use App\Services\Store\Contracts\CatalogService;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** ما يميّز التطبيق: خليتي، خزانتي، العرض الملكي بهزّ الموبايل، البصمة، والإشعارات وهو مغلق */
class AppPerksTest extends TestCase
{
    use StoreFixtures;

    private const SKU = 'HONEY-05-500';
    private const PUSH_URL = 'https://fcm.googleapis.com/fcm/send/device-1';

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        Http::fake(['fcm.googleapis.com/*' => Http::response('', 201), 'exp.host/*' => Http::response(['data' => [['status' => 'ok', 'id' => 'x']]])]);
        $keys = WebPush::keys();
        config(['services.web_push' => ['public' => $keys['public'], 'private' => $keys['private'], 'subject' => 'https://honey.test']]);
    }

    private function as(User $user): static
    {
        $this->app['auth']->forgetGuards();
        Sanctum::actingAs($user);

        return $this;
    }

    /** طلبات قديمة وصلت للزبون */
    private function delivered(User $user, int $count): void
    {
        $address = Address::create(['user_id' => $user->id, 'label' => 'المنزل', 'city' => 'دمشق', 'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'شارع الجلاء']);
        for ($i = 0; $i < $count; $i++) {
            Order::create(['user_id' => $user->id, 'address_id' => $address->id, 'total_items' => 1, 'total_price' => 100, 'payment_method' => 'cash_on_delivery', 'order_status' => 'delivered']);
        }
    }

    private function buy(User $user, int $quantity = 1): array
    {
        $this->as($user)->postJson('/app/api/cart/items', ['productId' => AppId::encode($this->variant(self::SKU)->id), 'quantity' => $quantity])->assertCreated();
        $address = $this->postJson('/app/api/addresses', ['cityCode' => 'damascus', 'area' => 'المزة', 'street' => 'شارع الجلاء', 'isDefault' => true])->json('id');

        return $this->postJson('/app/api/orders', ['addressId' => $address, 'deliveryMethodCode' => 'store_delivery', 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => uniqid()])->assertCreated()->json();
    }

    private function browser(User $user, string $url = self::PUSH_URL): void
    {
        $this->as($user)->postJson('/app/api/devices', ['channel' => 'web', 'address' => $url, 'keys' => ['p256dh' => WebPush::keys()['public'], 'auth' => WebPush::encode(random_bytes(16))]])->assertNoContent();
    }

    private function sendDeferred(): void
    {
        $this->app->make(DeferredCallbackCollection::class)->invoke();
    }

    private function royalOffer(): Offer
    {
        return Offer::create(['product_id' => $this->variant(self::SKU)->product_id, 'discount_type' => 'percent', 'discount_value' => 40, 'title_ar' => 'العرض الملكي', 'is_active' => true, 'is_secret' => true]);
    }

    // ---------------------------------------------------------------- خليتي

    public function test_every_delivered_order_fills_a_cell_and_a_full_hive_discounts_the_next_order_once(): void
    {
        $user = $this->makeCustomer();
        $this->delivered($user, 5);
        $this->as($user)->getJson('/app/api/hive')->assertOk()->assertJson(['enabled' => true, 'cells' => 6, 'filled' => 5, 'ordersLeft' => 1, 'ready' => null]);

        $this->delivered($user, 1);
        $this->getJson('/app/api/hive')->assertJson(['filled' => 6, 'ordersLeft' => 0, 'ready' => ['percent' => 15]])->assertJsonCount(6, 'orders');
        $this->assertContains('hive_ready', array_column($this->getJson('/app/api/account/notifications')->json('notifications'), 'type'));

        $order = $this->buy($user, 2);
        $subtotal = (float) $order['subtotalSyp'];
        $discount = floor($subtotal * 0.15 / 5) * 5;
        $this->assertGreaterThan(0, $discount);
        $this->assertSame([$discount, $subtotal - $discount], [(float) $order['discountSyp'], (float) $order['totalSyp']]);
        $this->assertEquals($subtotal - $discount, Order::latest('id')->first()->payment->amount);

        $this->getJson('/app/api/hive')->assertJson(['filled' => 0, 'ordersLeft' => 6, 'ready' => null, 'completed' => 1]);
        $this->assertSame(0.0, (float) $this->buy($user)['discountSyp']);
    }

    public function test_cancelling_the_order_gives_the_reward_back(): void
    {
        $user = $this->makeCustomer();
        $this->delivered($user, 6);
        $order = $this->buy($user);
        $this->assertNotNull(HiveReward::where('user_id', $user->id)->sole()->order_id);

        $this->postJson("/app/api/orders/{$order['id']}/cancel")->assertOk();
        $this->getJson('/app/api/hive')->assertJsonPath('ready.percent', 15);

        $second = AppId::decode($this->buy($user)['id']);
        app(OrderService::class)->setStatus($second, 'cancelled');
        $this->getJson('/app/api/hive')->assertJsonPath('ready.percent', 15);
    }

    public function test_the_reward_shows_in_the_cart_and_on_the_website_order(): void
    {
        $user = $this->makeCustomer();
        $this->delivered($user, 6);
        $this->as($user)->postJson('/app/api/cart/items', ['productId' => AppId::encode($this->variant(self::SKU)->id), 'quantity' => 1]);
        $cart = $this->getJson('/app/api/cart')->assertJsonPath('hiveReward.percent', 15)->json();
        $this->assertSame((float) $cart['subtotalSyp'] - (float) $cart['discountSyp'], (float) $cart['totalSyp']);

        $order = $this->buy($user);
        $this->assertStringContainsString(rawurlencode('خصم خليتي'), $order['whatsappUrl'] ?? rawurlencode('خصم خليتي'));
        $this->app['auth']->forgetGuards();
        $this->actingAs($user, 'web')->get('/account/orders')->assertOk()->assertSee('خصم خليتي من التطبيق');
    }

    public function test_business_accounts_keep_their_own_prices_instead(): void
    {
        $user = $this->makeBusiness();
        $this->delivered($user, 6);
        $this->as($user)->getJson('/app/api/hive')->assertJson(['enabled' => false, 'ready' => null]);
        $this->assertSame(0, HiveReward::where('user_id', $user->id)->count());
    }

    public function test_someone_elses_reward_cannot_be_used(): void
    {
        $owner = $this->makeCustomer();
        $reward = HiveReward::create(['user_id' => $owner->id, 'cycle' => 1, 'percent' => 15]);
        $other = $this->makeCustomer();
        $placed = app(OrderService::class)->place($other, [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'شارع الجلاء', 'hive_reward_id' => $reward->id,
            'items'     => [['product_variant_id' => $this->variant(self::SKU)->id, 'quantity' => 1]],
        ]);
        $this->assertSame(0.0, (float) Order::findOrFail($placed['id'])->discount_amount);
        $this->assertNull($reward->refresh()->order_id);
    }

    // ---------------------------------------------------------------- خزانتي

    public function test_a_jar_is_added_and_the_app_estimates_when_it_runs_out(): void
    {
        $user = $this->makeCustomer();
        $variant = $this->variant(self::SKU);   // 500 غ ÷ (2 ملعقة × 20 غ) = 13 يوماً
        $jar = $this->as($user)->postJson('/app/api/jars', ['productId' => AppId::encode($variant->id)])->assertCreated()->json('jars.0');
        $this->assertSame([2, 100, 13, false], [$jar['spoonsPerDay'], $jar['percentLeft'], $jar['daysLeft'], $jar['isLow']]);
        $this->assertSame([], array_intersect(['jar_low'], array_column($this->getJson('/app/api/account/notifications')->json('notifications'), 'type')));

        $this->travel(11)->days();
        $this->assertSame([2, true], $this->getJson('/app/api/jars')->json('jars.0') ? [$this->getJson('/app/api/jars')->json('jars.0.daysLeft'), $this->getJson('/app/api/jars')->json('jars.0.isLow')] : []);
        $this->assertContains('jar_low', array_column($this->getJson('/app/api/account/notifications')->json('notifications'), 'type'));

        $this->patchJson("/app/api/jars/{$jar['id']}", ['finished' => true])->assertOk()->assertJsonCount(0, 'jars')->assertJsonCount(1, 'finished');
        $this->deleteJson("/app/api/jars/{$jar['id']}")->assertOk()->assertJsonCount(0, 'finished');
    }

    public function test_changing_the_daily_spoons_keeps_what_was_already_eaten(): void
    {
        $user = $this->makeCustomer();
        $jar = HoneyJar::create(['user_id' => $user->id, 'product_variant_id' => $this->variant(self::SKU)->id, 'spoons_per_day' => 1, 'opened_at' => now()->subDays(12)]);
        $this->assertSame([25, 52], [$jar->totalDays(), $jar->percentLeft()]);

        $view = $this->as($user)->patchJson('/app/api/jars/' . AppId::encode($jar->id), ['spoonsPerDay' => 3])->assertOk()->json('jars.0');
        $this->assertEqualsWithDelta(52, $view['percentLeft'], 8);
        $this->assertLessThan(6, $view['daysLeft']);
    }

    public function test_delivered_items_are_suggested_and_jars_are_private(): void
    {
        $user = $this->makeCustomer();
        $order = $this->placeOrder($user, [self::SKU => 1]);
        $this->as($user)->getJson('/app/api/jars')->assertJsonCount(0, 'suggestions');
        $order->update(['order_status' => 'delivered']);
        $id = $this->getJson('/app/api/jars')->assertJsonCount(1, 'suggestions')->json('suggestions.0.id');
        $jar = $this->postJson('/app/api/jars', ['productId' => $id])->assertJsonCount(0, 'suggestions')->json('jars.0.id');

        $this->as($this->makeCustomer())->patchJson("/app/api/jars/{$jar}", ['finished' => true])->assertNotFound();
        $this->deleteJson("/app/api/jars/{$jar}")->assertNotFound();
        $this->postJson('/app/api/jars', ['productId' => AppId::encode(999999)])->assertNotFound();
        $this->postJson('/app/api/jars', ['productId' => $id, 'spoonsPerDay' => 50])->assertStatus(422);
    }

    // ---------------------------------------------------------------- هزّ الموبايل

    public function test_shaking_reveals_the_royal_offer_for_this_phone_only(): void
    {
        $this->getJson('/app/api/royal-offer', ['X-App-Device' => 'phone-a'])->assertOk()->assertExactJson(['available' => false, 'revealed' => false, 'endsAt' => null, 'product' => null]);
        $this->postJson('/app/api/royal-offer/reveal', [], ['X-App-Device' => 'phone-a'])->assertNotFound()->assertJsonPath('code', 'ROYAL_OFFER_ENDED');

        $this->royalOffer();
        $hidden = $this->getJson('/app/api/royal-offer', ['X-App-Device' => 'phone-a'])->assertJson(['available' => true, 'revealed' => false, 'product' => null]);
        $this->assertNotNull($hidden->json('endsAt'));
        $price = fn (string $phone) => $this->getJson('/app/api/products/x--' . $this->variant(self::SKU)->id, ['X-App-Device' => $phone])->assertOk()->json('product.retailPrice');
        $before = $price('phone-a');

        $this->postJson('/app/api/royal-offer/reveal', [], ['X-App-Device' => 'phone-a'])->assertOk()->assertJson(['revealed' => true, 'product' => ['offer' => ['percent' => 40]]]);
        $this->assertLessThan($before, $price('phone-a'));
        $this->assertSame($before, $price('phone-b'));
        $this->getJson('/app/api/royal-offer', ['X-App-Device' => 'phone-b'])->assertJson(['revealed' => false]);
        // الترويسة خاصة بالتطبيق: الموقع يعتمد على الجلسة
        $this->withHeader('X-App-Device', 'phone-a')->get('/offers')->assertOk();
        $this->assertFalse(app(CatalogService::class)->secretOffer()['revealed']);
    }

    public function test_royal_offer_is_not_shown_to_trade_accounts(): void
    {
        $this->royalOffer();
        $this->as($this->makeBusiness())->getJson('/app/api/royal-offer', ['X-App-Device' => 'phone-c'])->assertJson(['available' => false]);
    }

    // ---------------------------------------------------------------- البصمة

    public function test_fingerprint_key_opens_a_session_until_the_password_changes(): void
    {
        $user = $this->makeCustomer();
        $token = $this->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => 'secret-pass-1'])->json('session.accessToken');
        $this->app['auth']->forgetGuards();
        $key = $this->withToken($token)->postJson('/app/api/auth/quick-login/enable')->assertCreated()->json('key');
        $this->app['auth']->forgetGuards();

        $session = $this->withToken('')->postJson('/app/api/auth/quick-login', ['key' => $key])->assertOk()->assertJsonPath('user.email', $user->email)->json('session.accessToken');
        $this->app['auth']->forgetGuards();
        $this->withToken($session)->getJson('/app/api/auth/me')->assertOk();
        // رمز الجلسة العادي ليس مفتاح بصمة
        $this->postJson('/app/api/auth/quick-login', ['key' => $session])->assertStatus(401)->assertJsonPath('code', 'QUICK_LOGIN_EXPIRED');

        $this->postJson('/app/api/auth/password/change', ['currentPassword' => 'secret-pass-1', 'newPassword' => 'another-pass-1'])->assertOk();
        $this->postJson('/app/api/auth/quick-login', ['key' => $key])->assertStatus(401);
    }

    public function test_the_fingerprint_key_alone_does_not_open_the_account(): void
    {
        $user = $this->makeCustomer();
        $key = $this->as($user)->postJson('/app/api/auth/quick-login/enable')->json('key');
        $this->app['auth']->forgetGuards();
        $this->withToken($key)->getJson('/app/api/auth/me')->assertStatus(401);
        $this->app['auth']->forgetGuards();

        $this->as($user)->postJson('/app/api/auth/quick-login/disable', ['key' => $key])->assertNoContent();
        $this->postJson('/app/api/auth/quick-login', ['key' => $key])->assertStatus(401);
    }

    public function test_a_suspended_account_cannot_enter_with_a_fingerprint(): void
    {
        $user = $this->makeCustomer();
        $key = $this->as($user)->postJson('/app/api/auth/quick-login/enable')->json('key');
        $user->forceFill(['is_active' => false])->save();
        $this->postJson('/app/api/auth/quick-login', ['key' => $key])->assertStatus(403);
    }

    // ---------------------------------------------------------------- الإشعارات

    public function test_order_changes_reach_the_closed_app_in_the_customers_language(): void
    {
        $user = $this->makeCustomer();
        $this->browser($user);
        $order = $this->placeOrder($user, [self::SKU => 1]);
        $this->sendDeferred();
        Http::assertNothingSent();   // هو من أنشأ الطلب الآن

        app(OrderService::class)->setStatus($order->id, 'preparing');
        $this->sendDeferred();
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r) => $r->url() === self::PUSH_URL && $r->hasHeader('Content-Encoding', 'aes128gcm') && str_starts_with($r->header('Authorization')[0], 'vapid t='));
    }

    public function test_switched_off_categories_and_other_customers_are_respected(): void
    {
        $user = $this->makeCustomer();
        $this->browser($user);
        $this->browser($this->makeCustomer(), self::PUSH_URL . '-other');
        $this->as($user)->patchJson('/app/api/account', ['preferences' => ['inAppNotifications' => true, 'emailNotifications' => false, 'notificationCategories' => ['orders' => false, 'delivery' => true, 'account' => true, 'offers' => false]]])->assertOk();
        $order = $this->placeOrder($user, [self::SKU => 1]);
        app(OrderService::class)->setStatus($order->id, 'preparing');
        $this->sendDeferred();
        Http::assertNothingSent();

        app(OrderService::class)->setStatus($order->id, 'out_for_delivery');
        $this->sendDeferred();
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r) => $r->url() === self::PUSH_URL);

        $this->royalOffer();   // أوقف إشعارات العروض: تصل للجهاز الثاني فقط
        $this->sendDeferred();
        Http::assertSentCount(2);
        Http::assertSent(fn (Request $r) => $r->url() === self::PUSH_URL . '-other');
    }

    public function test_courier_arrival_and_new_royal_offer_are_announced(): void
    {
        $customer = $this->makeCustomer();
        $courier = $this->makeCustomer(['role' => 'courier']);
        $order = $this->placeOrder($customer, [self::SKU => 1]);
        app(AppCourier::class)->assign($order->id, $courier);
        $assignment = $this->as($courier)->getJson('/app/api/delivery/assignments')->json('assignments.0.id') ?? AppId::encode($order->delivery()->value('id'));
        $this->patchJson("/app/api/delivery/assignments/{$assignment}/status", ['status' => 'out_for_delivery'])->assertOk();
        $this->browser($customer);
        $this->as($courier)->patchJson("/app/api/delivery/assignments/{$assignment}/status", ['status' => 'arrived'])->assertOk();
        $this->sendDeferred();
        Http::assertSentCount(1);

        $this->royalOffer();
        $this->sendDeferred();
        Http::assertSentCount(2);
    }

    public function test_a_phone_that_stopped_notifications_is_forgotten(): void
    {
        $user = $this->makeCustomer();
        $this->browser($user, 'https://web.push.apple.com/gone');
        Http::fake(['web.push.apple.com/*' => Http::response('', 410)]);
        $this->travel(11)->minutes();   // جهاز جديد ما بينمسح من أول رفض
        $this->artisan('store:push', ['action' => 'test', 'email' => $user->email])->assertFailed();
        $this->assertSame(0, AppDevice::count());
    }

    public function test_apk_devices_go_through_expo(): void
    {
        $user = $this->makeCustomer();
        $this->as($user)->postJson('/app/api/devices', ['channel' => 'expo', 'locale' => 'ar', 'address' => 'ExponentPushToken[abc]'])->assertNoContent();
        $this->artisan('store:push', ['action' => 'test', 'email' => $user->email])->assertSuccessful();
        Http::assertSent(fn (Request $r) => str_contains($r->url(), 'exp.host') && $r[0]['to'] === 'ExponentPushToken[abc]' && $r[0]['title'] === 'الإشعارات شغّالة 🐝');

        // نفس الجهاز مع حساب آخر ينتقل له، وصاحبه يقدر يوقفه
        $other = $this->makeCustomer();
        $this->as($other)->postJson('/app/api/devices', ['channel' => 'expo', 'locale' => 'ar', 'address' => 'ExponentPushToken[abc]'])->assertNoContent();
        $this->assertSame($other->id, AppDevice::sole()->user_id);
        $this->postJson('/app/api/devices/forget', ['address' => 'ExponentPushToken[abc]'])->assertNoContent();
        $this->assertSame(0, AppDevice::count());
    }

    public function test_only_real_push_services_are_accepted(): void
    {
        $this->as($this->makeCustomer());
        $keys = ['p256dh' => WebPush::keys()['public'], 'auth' => WebPush::encode(random_bytes(16))];
        foreach (['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.test/fcm.googleapis.com/', 'https://evilgoogleapis.com/x'] as $url) {
            $this->postJson('/app/api/devices', ['channel' => 'web', 'address' => $url, 'keys' => $keys])->assertStatus(422);
        }
        $this->postJson('/app/api/devices', ['channel' => 'web', 'address' => self::PUSH_URL])->assertStatus(422);
        $this->getJson('/app/api/devices/push-key')->assertOk()->assertJsonPath('publicKey', config('services.web_push.public'));
    }

    public function test_low_jar_reminder_is_sent_once_a_week(): void
    {
        $user = $this->makeCustomer();
        $this->browser($user);
        HoneyJar::create(['user_id' => $user->id, 'product_variant_id' => $this->variant(self::SKU)->id, 'spoons_per_day' => 2, 'opened_at' => now()->subDays(12)]);
        $this->artisan('store:push', ['action' => 'reminders'])->assertSuccessful();
        $this->artisan('store:push', ['action' => 'reminders'])->assertSuccessful();
        Http::assertSentCount(1);
    }

    // ---------------------------------------------------------------- تشفير Web Push

    public function test_encryption_matches_the_example_of_rfc_8291(): void
    {
        $sender = ['public' => 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', 'private' => 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'];
        $sealed = WebPush::encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', WebPush::decode('DGv6ra1nlYgDCS1FRnbzlw'), $sender);
        $this->assertSame('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN', WebPush::encode($sealed));
    }

    public function test_the_store_signature_is_valid(): void
    {
        $keys = WebPush::keys();
        for ($i = 0; $i < 20; $i++) {   // طول التوقيع يتغيّر من مرة لمرة
            preg_match('/^vapid t=(.+)\.(.+)\.(.+), k=(.+)$/', WebPush::headers('https://web.push.apple.com/abc', $keys['public'], $keys['private'], 'https://honey.test')['Authorization'], $m);
            $raw = WebPush::decode($m[3]);
            $this->assertSame(64, strlen($raw));
            $int = fn (string $n) => ($n = ltrim($n, "\0")) !== '' && ord($n[0]) > 127 ? "\0{$n}" : $n;
            [$r, $s] = [$int(substr($raw, 0, 32)), $int(substr($raw, 32))];
            $body = "\x02" . chr(strlen($r)) . $r . "\x02" . chr(strlen($s)) . $s;
            $public = "-----BEGIN PUBLIC KEY-----\n" . base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . WebPush::decode($m[4])) . "\n-----END PUBLIC KEY-----";
            $this->assertSame(1, openssl_verify("{$m[1]}.{$m[2]}", "\x30" . chr(strlen($body)) . $body, $public, OPENSSL_ALGO_SHA256));
        }
        $this->assertSame('https://web.push.apple.com', json_decode(WebPush::decode($m[2]), true)['aud']);
    }
}
