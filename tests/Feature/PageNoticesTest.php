<?php

namespace Tests\Feature;

use App\Models\Delivery;
use App\Models\Order;
use App\Models\PageDevice;
use App\Models\Supplier;
use App\Models\SupplierPrice;
use App\Models\SupplyOrder;
use App\Models\User;
use App\Services\Admin\AdminCouriers;
use App\Services\Admin\AdminOrders;
use App\Services\Admin\AdminSuppliers;
use App\Services\Delivery\CourierPortal;
use App\Services\MobileApp\WebPush;
use App\Services\Notify\BrowserPush;
use App\Services\Notify\PageNotices;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** تنبيهات الجوال من صفحات الموقع وهي مسكّرة: المورد، المندوب، والزبون */
class PageNoticesTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private User $courier;
    private User $customer;

    /** @var list<array{to:string, title:string, body:string, url:string, tag:string}> ما وصل الجوالات */
    private array $sent = [];

    protected function setUp(): void
    {
        parent::setUp();
        $keys = WebPush::keys();
        config(['services.web_push' => ['public' => $keys['public'], 'private' => $keys['private'], 'subject' => 'https://honey.test']]);
        Http::preventStrayRequests();
        Http::fake(['fcm.googleapis.com/*' => Http::response('', 201)]);
        // نقرأ الرسالة قبل تشفيرها
        $this->app->bind(BrowserPush::class, fn () => new class($this->sent) extends BrowserPush {
            public function __construct(private array &$sent)
            {
            }

            public function send(\Illuminate\Support\Collection $devices, callable $message): int
            {
                foreach ($devices as $device) {
                    $this->sent[] = ['to' => basename($device->address)] + $message($device);
                }

                return parent::send($devices, $message);
            }
        });
        $this->admin = $this->makeAdmin();
        $this->courier = $this->makeCustomer(['role' => 'courier', 'first_name' => 'سامر', 'last_name' => 'ديب', 'phone' => '0933000111']);
        $this->customer = $this->makeCustomer(['first_name' => 'هبة', 'last_name' => 'نور']);
    }

    private function phone(string $name, array $more = []): array
    {
        return $more + ['address' => "https://fcm.googleapis.com/fcm/send/{$name}", 'keys' => ['p256dh' => WebPush::keys()['public'], 'auth' => WebPush::encode(random_bytes(16))], 'locale' => 'ar'];
    }

    /** @return list<string> العناوين التي وصلت منذ آخر سؤال */
    private function arrived(?string $phone = null): array
    {
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $sent = $phone ? array_filter($this->sent, fn ($s) => $s['to'] === $phone) : $this->sent;
        $this->sent = [];

        return array_values(array_column($sent, 'title'));
    }

    private function order(string $area = 'المزة', string $status = 'preparing'): Order
    {
        $order = $this->placeOrder($this->customer, ['HONEY-05-500' => 1], ['area' => $area]);
        if ($status !== 'pending') {
            app(OrderService::class)->setStatus($order->id, $status);
        }
        $this->app['auth']->logout();
        $this->arrived();

        return $order->fresh();
    }

    private function supplier(): Supplier
    {
        $supplier = Supplier::create(['name' => 'مناحل الغوطة', 'contact_name' => 'أبو خالد', 'phone' => '0944555666', 'is_active' => true]);
        foreach (['HONEY-05-500', 'HONEY-01-500'] as $sku) {
            SupplierPrice::create(['supplier_id' => $supplier->id, 'product_variant_id' => $this->variant($sku)->id, 'unit_price' => 900]);
        }

        return $supplier;
    }

    public function test_the_courier_turns_it_on_once_and_every_new_order_rings(): void
    {
        $page = '/courier/' . $this->courier->courier_token;
        $this->get($page)->assertOk()->assertSee('<notify-me', false)->assertSee("{$page}/notify")->assertSee("{$page}/app.webmanifest");
        $this->postJson("{$page}/notify", $this->phone('samer'))->assertNoContent();
        $this->assertSame(['التنبيهات شغّالة 🐝'], $this->arrived());

        // فتح الصفحة مرة تانية: تجديد صامت، بلا تكرار
        $this->postJson("{$page}/notify", $this->phone('samer', ['again' => true]))->assertNoContent();
        $this->assertSame([], $this->arrived());
        $this->assertSame(1, PageDevice::count());

        $order = $this->order();
        app(AdminOrders::class)->assign($order->id, $this->courier->id, $this->admin);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        [$notice] = $this->sent;
        $this->assertSame("معك طلب جديد رقم {$order->id} 🛵", $notice['title']);
        $this->assertStringContainsString('هبة نور، المزة. بتستلم ' . number_format((float) $order->total_price) . ' ليرة كاش.', $notice['body']);
        $this->assertSame("{$page}#order-{$order->id}", $notice['url']);
        $this->arrived();

        // نفس المندوب مرة تانية: ما في خبر. المتجر جهّز الطلب: خبر. المندوب نفسه حرّكه: ما بيرن عليه
        app(AdminOrders::class)->assign($order->id, $this->courier->id, $this->admin);
        $this->assertSame([], $this->arrived());
        app(OrderService::class)->setStatus($order->id, 'preparing');
        $this->assertSame([], $this->arrived());
        app(OrderService::class)->setStatus($order->id, 'out_for_delivery');
        $this->assertSame(["الطلب رقم {$order->id} جاهز للتوصيل 🛵"], $this->arrived());
        app(CourierPortal::class)->delivered($this->courier, Delivery::where('order_id', $order->id)->value('id'));
        $this->assertSame([], $this->arrived());

        // وقّفها
        $this->deleteJson("{$page}/notify", ['address' => $this->phone('samer')['address']])->assertNoContent();
        $this->assertSame(0, PageDevice::count());
    }

    public function test_orders_given_together_ring_once_and_moves_and_cancels_are_told(): void
    {
        $other = $this->makeCustomer(['role' => 'courier', 'first_name' => 'رامي', 'phone' => '0933000222']);
        $this->postJson("/courier/{$this->courier->courier_token}/notify", $this->phone('samer'));
        $this->postJson("/courier/{$other->courier_token}/notify", $this->phone('rami'));
        $this->arrived();
        [$a, $b, $c] = [$this->order('المزة'), $this->order('الميدان'), $this->order('المزة')];

        app(AdminCouriers::class)->give([$a->id, $b->id, $c->id], $this->courier->id, $this->admin);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertCount(1, $this->sent);
        $this->assertSame(['معك 3 طلبات جديدة 🛵', 'المزة، الميدان'], [$this->sent[0]['title'], $this->sent[0]['body']]);
        $this->arrived();

        app(AdminOrders::class)->assign($a->id, $other->id, $this->admin);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertEqualsCanonicalizing([['samer', "الطلب رقم {$a->id} انتقل لمندوب تاني"], ['rami', "معك طلب جديد رقم {$a->id} 🛵"]], array_map(fn ($s) => [$s['to'], $s['title']], $this->sent));
        $this->arrived();

        app(AdminOrders::class)->cancel($b->id, 'preparing', 'الزبون غيّر رأيه');
        $this->assertSame(["انلغى الطلب رقم {$b->id}"], $this->arrived('samer'));

        // سلّمه المتجر للمندوب وطلع بنفس الكبسة: خبر واحد
        $d = $this->order('كفرسوسة', 'preparing');
        app(AdminOrders::class)->advance($d->id, 'preparing', $this->admin, $this->courier->id);
        $this->assertSame(["معك طلب جديد رقم {$d->id} 🛵"], $this->arrived());

        // تغيير انرفض: ما بيوصل شي
        $done = $this->order('المزة', 'pending');
        rescue(fn () => app(AdminOrders::class)->assign($done->id, $this->courier->id, $this->admin), report: false);
        $this->assertSame([], $this->arrived());
    }

    public function test_the_supplier_rings_with_a_new_supply_order_and_what_the_store_decides(): void
    {
        $supplier = $this->supplier();
        $page = "/supplier/{$supplier->token}";
        $suppliers = app(AdminSuppliers::class);
        $this->get($page)->assertOk()->assertSee('خلّي طلبات المتجر ترن بجوالك');
        $this->assertFalse($suppliers->supplier($supplier->id)['notified']);
        $this->postJson("{$page}/notify", $this->phone('khaled'))->assertNoContent();
        $this->assertSame(['التنبيهات شغّالة 🐝'], $this->arrived());
        $this->assertTrue($suppliers->supplier($supplier->id)['notified']);

        $line = fn (int $n) => ['quantity' => $n, 'price' => 900.0];
        $id = $suppliers->place($supplier->id, [$this->variant('HONEY-05-500')->id => $line(10), $this->variant('HONEY-01-500')->id => $line(5)], null, $this->admin);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        [$notice] = $this->sent;
        $this->assertSame(['طلبية جديدة من عسل إسراء 🍯', '15 مرطبان من صنفين. اكبس لتجاوب عليها.', "{$page}#order-{$id}"], [$notice['title'], $notice['body'], $notice['url']]);
        $this->arrived();
        $this->actingAs($this->admin)->get("/admin/suppliers?supply={$id}")->assertOk()->assertSee('فما في داعي لواتساب إلا إذا تأخر');

        // جوابه هو ما بيرن عليه، وموافقة المتجر والإلغاء والاستلام بيرنوا
        $items = SupplyOrder::find($id)->items->pluck('id');
        $suppliers->answer($id, [$items[0] => ['answer' => 'other_price', 'price' => 950.0], $items[1] => ['answer' => 'agreed', 'price' => null]], $supplier->id);
        $this->assertSame([], $this->arrived());
        $suppliers->accept($id);
        $this->assertSame(['المتجر وافق على سعرك 👍'], $this->arrived());
        $suppliers->receive($id, $items->mapWithKeys(fn ($i) => [$i => ['arrived' => 5, 'good' => 5]])->all(), 0);
        $this->assertSame(["المتجر استلم الطلبية رقم {$id}"], $this->arrived());

        $second = $suppliers->place($supplier->id, [$this->variant('HONEY-05-500')->id => $line(3)], null, $this->admin);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertStringStartsWith('3 مرطبانات ' . $this->variant('HONEY-05-500')->product->name_ar, $this->sent[0]['body']);
        $this->arrived();
        $suppliers->cancel($second);
        $this->assertSame(["انلغت الطلبية رقم {$second}"], $this->arrived());
    }

    public function test_the_customer_follows_his_order_from_his_account_or_from_the_tracking_link(): void
    {
        $order = $this->order('المزة', 'pending');
        $track = '/track/' . $order->delivery->track_token;
        $this->postJson('/account/notify', $this->phone('hiba'))->assertUnauthorized();
        $this->actingAs($this->customer)->get('/account/orders')->assertOk()->assertSee('/account/notify')->assertSee($track);
        $this->postJson('/account/notify', $this->phone('hiba'))->assertNoContent();
        $this->app['auth']->logout();
        $this->get($track)->assertOk()->assertSee("{$track}/notify");
        $this->postJson("{$track}/notify", $this->phone('hiba', ['again' => true]));                     // نفس الجوال: خبر واحد
        $this->postJson("{$track}/notify", $this->phone('friend', ['again' => true, 'locale' => 'en']));   // جوال تاني معه الرابط
        $this->assertSame(['الإشعارات مفعّلة 🐝'], $this->arrived());

        app(OrderService::class)->setStatus($order->id, 'preparing');
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertSame([['hiba', 'بدأنا تجهيز طلبك 🍯', $track], ['friend', 'We started preparing your order 🍯', $track]], array_map(fn ($s) => [$s['to'], $s['title'], $s['url']], $this->sent));
        $this->arrived();

        // المندوب أخذه وبلّش التوصيل بنفسه، وصل، وسلّم
        app(AdminOrders::class)->assign($order->id, $this->courier->id, $this->admin);
        $delivery = $order->delivery->id;
        $courier = app(CourierPortal::class);
        $this->assertSame([], $this->arrived());
        $courier->start($this->courier, $delivery, true);
        $this->assertSame(['المندوب سامر في الطريق إليك 🚚'], $this->arrived('hiba'));
        $courier->arrived($this->courier, $delivery);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        $this->assertSame('جهّز ' . number_format((float) $order->total_price) . ' ليرة نقداً.', $this->sent[0]['body']);
        $this->arrived();
        $courier->delivered($this->courier, $delivery);
        $this->assertSame(['وصل طلبك 🎉', 'Your order was delivered 🎉'], $this->arrived());

        // خلص الطلب: اشتراك الرابط انتهى، واشتراك الحساب باقي للطلب الجاي، والزبون اللي ألغى بنفسه ما بيرن عليه
        $this->assertSame(['customer'], PageDevice::pluck('owner')->all());
        $this->get($track)->assertOk()->assertDontSee('<notify-me', false);
        $next = $this->order('المزة', 'pending');
        app(OrderService::class)->cancel($this->customer, $next->id);
        $this->assertSame([], $this->arrived());
    }

    public function test_an_order_already_out_tells_the_customer_when_his_turn_comes(): void
    {
        $this->actingAs($this->customer)->postJson('/account/notify', $this->phone('hiba', ['again' => true]));
        $order = $this->order('المزة', 'preparing');
        app(AdminOrders::class)->advance($order->id, 'preparing', $this->admin, $this->courier->id);
        $this->assertSame(['طلبك خرج مع المندوب سامر 🚚'], $this->arrived('hiba'));
        app(CourierPortal::class)->start($this->courier, $order->delivery->id, true);
        $this->assertSame(['المندوب سامر في الطريق إليك 🚚'], $this->arrived('hiba'));
    }

    public function test_the_admin_hears_with_the_dashboard_closed(): void
    {
        $this->actingAs($this->admin)->get('/admin')->assertOk()->assertSee('data-url="/admin/notify"', false);
        $this->postJson('/admin/notify', $this->phone('laptop'))->assertNoContent();
        $this->assertSame(['التنبيهات شغّالة 🐝'], $this->arrived('laptop'));

        // طلب جديد: نفس كلام الجرس، والكبسة تفتح الطلب
        $order = $this->placeOrder($this->customer, ['HONEY-05-500' => 1], ['area' => 'المزة']);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        [$notice] = array_values(array_filter($this->sent, fn ($s) => $s['to'] === 'laptop'));
        $this->assertStringContainsString('طلب جديد', $notice['title']);
        $this->assertStringContainsString('هبة نور', $notice['body']);
        $this->assertSame(["order-{$order->id}", "/admin/orders?order={$order->id}", '/admin'], [$notice['tag'], $notice['url'], $notice['home']]);
        $this->sent = [];

        // ما يفعله الأدمن بنفسه لا يصله، وحركة المندوب تصله
        app(OrderService::class)->setStatus($order->id, 'preparing');
        app(AdminOrders::class)->assign($order->id, $this->courier->id, $this->admin);
        app(OrderService::class)->setStatus($order->id, 'out_for_delivery');
        $this->assertSame([], $this->arrived('laptop'));
        app(CourierPortal::class)->start($this->courier, Delivery::where('order_id', $order->id)->value('id'), true);
        $this->assertSame(["سامر بلّش توصيل الطلب \u{2066}#{$order->id}\u{2069}"], $this->arrived('laptop'));
        app(OrderService::class)->setStatus($order->id, 'delivered', 'courier');
        $this->assertSame(["وصل الطلب \u{2066}#{$order->id}\u{2069}"], $this->arrived('laptop'));

        // جواب المورد، ورسالة، وتاجر
        $supplier = $this->supplier();
        $variant = $this->variant('HONEY-05-500')->id;
        $supply = SupplyOrder::with('items')->find(app(AdminSuppliers::class)->place($supplier->id, [$variant => ['quantity' => 6, 'price' => 900.0]], null, $this->admin));
        $this->assertSame([], $this->arrived('laptop'));
        $this->post("/supplier/{$supplier->fresh()->token}/answer/{$supply->id}", ['answers' => [$supply->items[0]->id => ['answer' => 'agreed', 'price' => null]]])->assertSessionHasNoErrors();
        $this->assertSame(['جواب من مناحل الغوطة'], $this->arrived('laptop'));
        $this->makeBusiness('merchant', 'pending');
        $this->assertSame(['تاجر جديد بدو موافقة'], $this->arrived('laptop'));

        // وقّفها، أو ما عاد أدمن
        $this->actingAs($this->admin)->deleteJson('/admin/notify', ['address' => $this->phone('laptop')['address']])->assertNoContent();
        $this->order(status: 'pending');
        $this->assertDatabaseMissing('page_devices', ['owner' => 'admin']);
        $this->actingAs($this->customer)->postJson('/admin/notify', $this->phone('laptop'))->assertForbidden();
    }

    public function test_one_phone_can_be_a_courier_and_a_supplier(): void
    {
        $supplier = $this->supplier();
        $phone = $this->phone('hamza');
        $this->postJson("/courier/{$this->courier->courier_token}/notify", $phone)->assertNoContent();
        $this->postJson("/supplier/{$supplier->token}/notify", $phone)->assertNoContent();
        $this->assertCount(2, $this->arrived());
        $this->deleteJson("/supplier/{$supplier->token}/notify", ['address' => $phone['address']]);
        $this->assertTrue(app(PageNotices::class)->reaches(PageNotices::COURIER, $this->courier->id));
        $this->assertFalse(app(PageNotices::class)->reaches(PageNotices::SUPPLIER, $supplier->id));
    }

    public function test_wrong_links_and_strange_addresses_are_refused(): void
    {
        foreach (['/courier/x/notify', '/supplier/x/notify', '/track/x/notify'] as $url) {
            $this->postJson($url, $this->phone('a'))->assertNotFound();
        }
        $this->get('/courier/x/app.webmanifest')->assertNotFound();
        $page = '/courier/' . $this->courier->courier_token;
        $this->postJson("{$page}/notify", ['address' => 'https://example.com/x'] + $this->phone('a'))->assertUnprocessable();
        $this->getJson("{$page}/app.webmanifest")->assertOk()->assertHeader('Content-Type', 'application/manifest+json')
            ->assertJson(['start_url' => $page, 'scope' => $page, 'display' => 'standalone']);
        $this->courier->update(['is_active' => false]);
        $this->postJson("{$page}/notify", $this->phone('a'))->assertNotFound();
        foreach (['icon-192', 'icon-512', 'icon-maskable', 'badge', 'apple-touch-icon'] as $icon) {
            $this->assertFileExists(public_path("icons/{$icon}.png"));
        }
    }

    public function test_a_cut_connection_is_tried_again_and_a_dead_phone_is_forgotten(): void
    {
        \Illuminate\Support\Sleep::fake();
        $this->app->bind(BrowserPush::class);
        $tries = 0;
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'fcm.googleapis.com/fcm/send/weak' => function (Request $r) use (&$tries) {
                return ++$tries < 3 ? throw new ConnectionException('cut') : Http::response('', 201);
            },
            'fcm.googleapis.com/fcm/send/gone' => Http::response('', 410),
        ]);
        $make = fn (string $name) => PageDevice::create(['owner' => 'courier', 'owner_id' => $this->courier->id, 'address_hash' => $name] + $this->phone($name));
        $this->assertSame(1, app(BrowserPush::class)->send(collect([$make('weak'), $make('gone')]), fn () => ['title' => 'x']));
        $this->assertSame(3, $tries);
        // جوال اشترك قبل لحظة والخدمة لسا ما بتعرفه: ما بينمسح. بعد شوي ولسا ما بتعرفه: انحذف فعلاً
        $this->assertSame(['weak', 'gone'], PageDevice::orderBy('id')->pluck('address_hash')->all());
        $this->travel(11)->minutes();
        app(BrowserPush::class)->send(PageDevice::where('address_hash', 'gone')->get(), fn () => ['title' => 'x']);
        $this->assertSame(['weak'], PageDevice::pluck('address_hash')->all());
    }

    public function test_without_keys_the_button_is_not_shown(): void
    {
        config(['services.web_push.private' => null]);
        $this->get('/courier/' . $this->courier->courier_token)->assertOk()->assertDontSee('<notify-me', false);
    }
}
