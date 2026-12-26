<?php

namespace Tests\Feature;

use App\Models\AppDevice;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminCouriers;
use App\Services\Admin\AdminOrders;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** صفحة المندوب برابطه الخاص، والتتبّع الحي للزبون من رابط واتساب ومن حسابه */
class CourierPageTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private User $courier;
    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
        $this->courier = $this->makeCustomer(['role' => 'courier', 'first_name' => 'سامر', 'last_name' => 'ديب', 'phone' => '0933000111']);
        $this->customer = $this->makeCustomer(['first_name' => 'هبة', 'phone' => '0944000222']);
    }

    /** طلب عم يتجهّز مع المندوب، وعنوانه على الخريطة */
    private function given(string $status = 'out_for_delivery', array $extra = []): Delivery
    {
        $order = $this->placeOrder($this->customer, ['HONEY-05-500' => 2], ['latitude' => 33.51, 'longitude' => 36.27, 'delivery_notes' => 'الجرس ما بيشتغل'] + $extra);
        app(OrderService::class)->setStatus($order->id, 'preparing');
        app(AdminOrders::class)->assign($order->id, $this->courier->id, $this->admin);
        if ($status !== 'preparing') {
            app(OrderService::class)->setStatus($order->id, $status);
        }
        $this->app['auth']->logout();

        return Delivery::where('order_id', $order->id)->firstOrFail();
    }

    private function url(string $path = '', ?User $courier = null): string
    {
        return '/courier/' . ($courier ?? $this->courier)->courier_token . $path;
    }

    private function step(Delivery $d, string $step, array $data = [])
    {
        return $this->postJson($this->url("/{$d->id}/{$step}"), $data);
    }

    private function sees(Delivery $d): array
    {
        return $this->getJson("/track/{$d->track_token}/live")->assertOk()->json();
    }

    public function test_every_courier_gets_a_link_of_his_own_that_never_changes(): void
    {
        $token = $this->courier->courier_token;
        $this->assertSame(24, strlen($token));
        $this->courier->update(['phone' => '0933000999']);
        $this->assertSame($token, $this->courier->fresh()->courier_token);
        $this->assertNull($this->customer->fresh()->courier_token);
        $this->assertArrayNotHasKey('courier_token', $this->courier->fresh()->toArray());

        // من اللوحة: الاسم والهاتف يكفيان
        $this->actingAs($this->admin)->post('/admin/couriers', ['name' => 'رامي الأحمد', 'phone' => '0966777888'])->assertSessionHasNoErrors()->assertSessionHas('done');
        $new = User::where('phone', '0966777888')->firstOrFail();
        $this->assertNotSame($token, $new->courier_token);
        $this->get("/admin/couriers?courier={$new->id}")->assertOk()->assertSee("/courier/{$new->courier_token}")->assertSee('ابعتله ياه بواتساب');
        $this->get($this->url('', $new))->assertOk()->assertSee('أهلين رامي')->assertSee('ما معك طلبات هلأ');
        // ولاحقاً يقدر ياخد دخول للتطبيق، ولازم الإيميل وكلمة السر سوا
        $form = ['name' => 'رامي الأحمد', 'phone' => '0966777888', 'is_active' => 1, 'email' => 'Rami@test.local'];
        $this->post("/admin/couriers/{$new->id}", $form)->assertSessionHasErrors('password');
        $this->post("/admin/couriers/{$new->id}", $form + ['password' => 'rami-pass-1'])->assertSessionHas('done');
        $this->assertSame('rami@test.local', $new->fresh()->email);
        $this->post('/admin/couriers', ['name' => 'ناقص', 'phone' => '0966777000', 'password' => 'only-a-pass'])->assertSessionHasErrors('email');
    }

    public function test_link_of_a_stranger_or_a_stopped_courier_does_not_open(): void
    {
        $this->get('/courier/not-a-real-token')->assertNotFound();
        $this->get('/track/not-a-real-token')->assertNotFound();
        $this->getJson('/track/not-a-real-token/live')->assertNotFound();
        $this->courier->update(['is_active' => false]);
        $this->get($this->url())->assertNotFound();
        $this->getJson($this->url('/state'))->assertNotFound();
    }

    public function test_page_shows_only_his_orders_with_what_he_needs(): void
    {
        $mine = $this->given();
        $sham = $this->given('preparing', ['payment_method' => 'sham_cash']);
        $free = $this->placeOrder($this->customer, ['HONEY-05-500' => 1]);
        $this->app['auth']->logout();
        $this->get($this->url())->assertOk()->assertSee('أهلين سامر')->assertSee("id=\"order-{$mine->order_id}\"", false)->assertSee("id=\"order-{$sham->order_id}\"", false)->assertDontSee("id=\"order-{$free->id}\"", false)
            ->assertSee('الجرس ما بيشتغل')->assertSee('tel:0944000222')->assertSee('destination=33.51,36.27')->assertSee(rawurlencode("/track/{$mine->track_token}"))
            ->assertSee(number_format($mine->order->total_price) . ' ليرة')->assertSee('ما بتاخد كاش')->assertSee('ناطرينك بالمتجر');

        // طلب مندوب آخر لا يتحرك من هذا الرابط
        $other = $this->makeCustomer(['role' => 'courier', 'first_name' => 'تاني']);
        $this->postJson($this->url("/{$mine->id}/start", $other), ['share' => true])->assertNotFound();
        $this->assertFalse($this->sees($mine)['live']);
    }

    public function test_customer_follows_the_courier_until_the_order_is_in_hand(): void
    {
        $d = $this->given();
        $this->assertSame(['waiting', false, null], [$this->sees($d)['stage'], $this->sees($d)['live'], $this->sees($d)['at']]);
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertStatus(409);   // لسا ما بلّش

        $this->step($d, 'start', ['share' => true])->assertOk()->assertJsonPath('live.id', $d->id)->assertJsonPath('live.name', 'هبة');
        $this->assertSame(['coming', true, null], [$this->sees($d)['stage'], $this->sees($d)['live'], $this->sees($d)['minutes']]);
        $this->step($d, 'location', ['lat' => 95, 'lng' => 36.28])->assertUnprocessable();
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28, 'accuracy' => 11.5])->assertOk();
        $now = $this->sees($d);
        $this->assertEquals([33.52, 36.28, 11.5], array_values($now['at']));
        $this->assertGreaterThan(0, $now['minutes']);
        $this->assertSame(['المندوب سامر في الطريق إليك', 'سامر ديب', false], [$now['title']['ar'], $now['courier']['name'], $now['stale']]);

        // الإشارة انقطعت: لا وقت وصول مبني على موقع قديم
        $this->travel(3)->minutes();
        $this->assertSame([true, null], [$this->sees($d)['stale'], $this->sees($d)['minutes']]);
        $this->travelBack();

        $this->step($d, 'arrived')->assertOk();
        $this->assertSame('arrived', $this->sees($d)['stage']);
        $this->step($d, 'delivered')->assertOk()->assertJsonPath('live', null);
        $done = $this->sees($d);
        $this->assertSame(['delivered', null, null, 0], [$done['stage'], $done['at'], $done['courier'], $done['due']]);
        $this->assertSame(['paid', $this->courier->id], [$d->order->payment->status, $d->order->payment->collected_by]);
        $this->assertSame((float) $d->order->total_price, app(AdminCouriers::class)->cashWith($this->courier->id));
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertStatus(409);
        $this->step($d, 'delivered')->assertStatus(409);
    }

    public function test_only_the_customer_he_is_driving_to_sees_him(): void
    {
        [$first, $second] = [$this->given(), $this->given()];
        $this->step($first, 'start', ['share' => true])->assertOk();
        $this->step($first, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertOk();
        $this->step($second, 'start', ['share' => true])->assertOk()->assertJsonPath('live.id', $second->id);
        $this->assertSame(['waiting', null], [$this->sees($first)['stage'], $this->sees($first)['at']]);
        $this->step($first, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertStatus(409);
        $this->step($second, 'location', ['lat' => 33.53, 'lng' => 36.29])->assertOk();
        $this->assertNotNull($this->sees($second)['at']);
        $this->step($second, 'stop')->assertOk()->assertJsonPath('live', null);
        $this->assertNull($this->sees($second)['at']);
    }

    public function test_customer_hears_about_it_once_when_his_turn_comes(): void
    {
        $d = $this->given();
        AppDevice::create(['user_id' => $this->customer->id, 'channel' => AppDevice::EXPO, 'address' => 'ExponentPushToken[x]', 'address_hash' => hash('sha256', 'x'), 'locale' => 'ar']);
        Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok', 'id' => 'x']]])]);
        $this->step($d, 'start', ['share' => true])->assertOk();
        $this->step($d, 'stop')->assertOk();
        $this->step($d, 'start', ['share' => true])->assertOk();
        $heading = Http::recorded(fn ($request) => str_contains(json_encode($request->data(), JSON_UNESCAPED_UNICODE), 'المندوب جاي لعندك هلأ'));
        $this->assertCount(1, $heading);
    }

    public function test_start_takes_the_order_out_of_the_store_even_without_gps(): void
    {
        $d = $this->given('preparing');
        $this->step($d, 'start', ['share' => false])->assertOk()->assertJsonPath('live', null);
        $this->assertSame('out_for_delivery', $d->order->fresh()->order_status);
        $this->assertSame('waiting', $this->sees($d)['stage']);
        $this->step($d, 'delivered')->assertOk();
        $this->assertSame('delivered', $d->order->fresh()->order_status);
    }

    public function test_store_decision_stops_the_sharing(): void
    {
        $d = $this->given();
        $this->step($d, 'start', ['share' => true])->assertOk();
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertOk();
        app(OrderService::class)->setStatus($d->order_id, 'cancelled', 'store: تجربة');
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertStatus(409);
        $this->assertSame(['cancelled', null, null], [$this->sees($d)['stage'], $this->sees($d)['at'], $this->sees($d)['courier']]);
        $this->get($this->url())->assertOk()->assertDontSee("id=\"order-{$d->order_id}\"", false);
    }

    public function test_state_sends_the_cards_only_when_something_changed(): void
    {
        $this->given();
        $stamp = $this->getJson($this->url('/state'))->assertOk()->assertJsonStructure(['stamp', 'html', 'ids'])->json('stamp');
        $this->getJson($this->url("/state?stamp={$stamp}"))->assertOk()->assertJsonMissingPath('html')->assertJsonPath('stamp', $stamp);
        $new = $this->given();
        $this->assertContains($new->order_id, $this->getJson($this->url("/state?stamp={$stamp}"))->assertOk()->json('ids'));
    }

    public function test_tracking_page_opens_without_an_account_and_keeps_the_address_private(): void
    {
        $d = $this->given();
        $this->get("/track/{$d->track_token}")->assertOk()->assertSee("#{$d->order_id}")->assertSee('طلبك مع المندوب سامر')->assertSee('سامر ديب')
            ->assertDontSee('شارع الجلاء')->assertDontSee('0944000222')->assertDontSee('الجرس ما بيشتغل');
        $this->withSession(['locale' => 'en'])->get("/track/{$d->track_token}")->assertOk()->assertSee('Your order is with سامر')->assertSee('Cash on delivery');
    }

    public function test_customer_follows_from_his_account_too(): void
    {
        $d = $this->given();
        $this->actingAs($this->customer)->get('/account/orders')->assertOk()->assertSee("/track/{$d->track_token}/live")->assertDontSee('مع تطبيق التوصيل');
    }

    public function test_dashboard_sends_both_links_and_notices_the_start(): void
    {
        $d = $this->given('preparing');
        $road = fn () => app(AdminOrders::class)->find($d->order_id)['road'];
        $this->assertSame('store', $road()['at']);
        $this->assertStringContainsString(rawurlencode("/courier/{$this->courier->courier_token}"), $road()['courier']);
        $this->assertStringContainsString('wa.me/963933000111', $road()['courier']);
        $this->assertStringContainsString(rawurlencode("/track/{$d->track_token}"), $road()['track']);
        $this->assertStringContainsString('wa.me/963944000222', $road()['track']);

        app(OrderService::class)->setStatus($d->order_id, 'out_for_delivery');
        $stamp = app(AdminBoard::class)->stamp();
        $this->step($d, 'start', ['share' => true])->assertOk();
        $this->assertNotSame($stamp, app(AdminBoard::class)->stamp());
        $this->assertSame('coming', $road()['at']);
        $this->actingAs($this->admin)->get("/admin/orders?order={$d->order_id}")->assertOk()->assertSee('ابعت للمندوب رابطه')->assertSee('ابعت للزبون رابط التتبع')->assertSee('شوف وين صار');
        $this->get("/admin/couriers?courier={$this->courier->id}")->assertOk()->assertSee('شوف وين صار');

        $this->app['auth']->logout();
        $this->step($d, 'delivered')->assertOk();
        $this->assertNull($road());
    }

    public function test_courier_who_could_not_deliver_leaves_the_decision_to_the_store(): void
    {
        $d = $this->given();
        $this->step($d, 'start', ['share' => true])->assertOk();
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertOk();
        $this->step($d, 'failed')->assertUnprocessable();
        $this->step($d, 'failed', ['reason' => 'because'])->assertUnprocessable();
        $this->step($d, 'failed', ['reason' => 'later', 'note' => 'بكرا العصر'])->assertOk()->assertJsonPath('live', null)->assertJsonPath('html', fn (string $html) => str_contains($html, 'ما تسلّم'));
        $this->step($d, 'failed', ['reason' => 'later'])->assertStatus(409);   // كبسة تانية
        $this->step($d, 'location', ['lat' => 33.52, 'lng' => 36.28])->assertStatus(409);

        // الزبون يعرف بلا موقع، والطلب مفتوح وبلا كاش محسوب
        $now = $this->sees($d);
        $this->assertSame(['failed', false, null, 'سنتواصل معك لنحدد الموعد المناسب لك.'], [$now['stage'], $now['live'], $now['at'], $now['text']['ar']]);
        $this->assertSame('out_for_delivery', $d->order->fresh()->order_status);
        $this->assertEquals(0, app(AdminCouriers::class)->cashWith($this->courier->id));

        // المتجر: تنبيه يرن، ومكتبي، والطلب نفسه
        $news = collect(app(\App\Services\Admin\AdminNews::class)->list($this->admin))->firstWhere('kind', 'failed');
        $this->assertTrue($news['new'] && $news['rings']);
        $this->assertStringContainsString('الزبون بدو ياه بوقت تاني، بكرا العصر', $news['text']);
        $this->assertSame(1, app(AdminOrders::class)->counts()['failed']);
        $this->actingAs($this->admin)->get("/admin/orders?status=failed&order={$d->order_id}")->assertOk()->assertSee('سامر ديب ما قدر يسلّمه')->assertSee('بكرا العصر')->assertSee('يجرّب مرة تانية');
        $this->get('/admin')->assertSee('طلبات ما قدر المندوب يسلّمها');

        // نفس المندوب يجرّب من جديد: يرجع الطلب عادياً، والتنبيه ما عاد ينتظر
        $this->post("/admin/orders/{$d->order_id}/courier", ['courier' => $this->courier->id])->assertSessionHas('done', "خبّرنا سامر ديب يجرّب الطلب #{$d->order_id} مرة تانية.");
        $this->assertSame(['waiting', 0], [$this->sees($d)['stage'], app(AdminOrders::class)->counts()['failed']]);
        $this->assertFalse(collect(app(\App\Services\Admin\AdminNews::class)->list($this->admin))->firstWhere('kind', 'failed')['new']);
        $this->step($d, 'start', ['share' => true])->assertOk();
        $this->assertSame('coming', $this->sees($d)['stage']);
        $this->step($d, 'delivered')->assertOk();
        $this->assertSame('delivered', $d->order->fresh()->order_status);
        $this->step($d, 'failed', ['reason' => 'later'])->assertStatus(409);
    }

    public function test_courier_can_go_back_by_himself_or_the_store_cancels(): void
    {
        $d = $this->given();
        $this->step($d, 'failed', ['reason' => 'no_answer'])->assertOk();
        $this->step($d, 'start', ['share' => false])->assertOk();
        $this->assertSame('on_the_way', $d->fresh()->delivery_status);
        $this->step($d, 'failed', ['reason' => 'refused'])->assertOk();
        $this->assertSame(2, \App\Models\OrderStatusEvent::where(['order_id' => $d->order_id, 'status' => 'failed'])->count());
        app(AdminOrders::class)->cancel($d->order_id, 'out_for_delivery', AdminOrders::CANCEL_REASONS[0]);
        $this->assertSame('cancelled', $this->sees($d)['stage']);
        $this->assertSame(0, app(AdminOrders::class)->counts()['failed']);

        // ولا ينقال عن طلب لسا بالمتجر
        $this->step($this->given('preparing'), 'failed', ['reason' => 'later'])->assertStatus(409);
    }

    public function test_app_courier_does_the_same_and_the_customer_hears(): void
    {
        $d = $this->given();
        $id = \App\Services\MobileApp\AppId::encode($d->id);
        $order = \App\Services\MobileApp\AppId::encode($d->order_id);
        \Laravel\Sanctum\Sanctum::actingAs($this->courier);
        $this->patchJson("/app/api/delivery/assignments/{$id}/status", ['status' => 'failed', 'reason' => 'x'])->assertStatus(409);
        $this->patchJson("/app/api/delivery/assignments/{$id}/status", ['status' => 'failed', 'reason' => 'not_home', 'note' => ' '])->assertOk()
            ->assertJsonPath('status', 'out_for_delivery')->assertJsonPath('failed.reasonAr', 'ما في حدا بالعنوان')->assertJsonPath('failed.note', null);
        \Laravel\Sanctum\Sanctum::actingAs($this->customer);
        $this->getJson("/app/api/orders/{$order}/tracking")->assertOk()->assertJsonPath('assignment.failed.customerEn', 'The courier found nobody at the address. We will contact you to set a new time.')->assertJsonPath('assignment.trackingActive', false);
        $this->assertContains('order_failed', array_column($this->getJson('/app/api/account/notifications')->assertOk()->json('notifications'), 'type'));
        \Laravel\Sanctum\Sanctum::actingAs($this->courier);
        $this->patchJson("/app/api/delivery/assignments/{$id}/status", ['status' => 'out_for_delivery'])->assertOk()->assertJsonPath('failed', null);
    }

    public function test_invoice_prints_the_order_with_its_tracking_code(): void
    {
        $d = $this->given();
        $this->get("/admin/orders/{$d->order_id}/invoice")->assertRedirect();
        $this->actingAs($this->admin)->get("/admin/orders/{$d->order_id}/invoice")->assertOk()->assertSee("#{$d->order_id}")->assertSee("/track/{$d->track_token}")
            ->assertSee(number_format($d->order->total_price) . ' ليرة')->assertSee('المطلوب عند الاستلام')->assertSee('0944000222');
        $this->get('/admin/orders/999999/invoice')->assertNotFound();
        $this->get("/admin/orders?order={$d->order_id}")->assertSee(route('admin.orders.invoice', $d->order_id));
    }
}
