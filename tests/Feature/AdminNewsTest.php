<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\Order;
use App\Models\Supplier;
use App\Models\SupplierPrice;
use App\Models\SupplyOrder;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\Admin\AdminBusiness;
use App\Services\Admin\AdminNews;
use App\Services\Admin\AdminSuppliers;
use App\Services\Store\Contracts\OrderService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** تنبيهات الجرس: ما الذي يرن، ما الذي يُكتب بلا رنّة، ومتى يصير مقروءاً */
class AdminNewsTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
    }

    /** @return array<string, array> التنبيهات حسب مفتاحها */
    private function news(?User $admin = null): array
    {
        return array_column(app(AdminNews::class)->list($admin ?? $this->admin), null, 'key');
    }

    private function order(): Order
    {
        return $this->placeOrder($this->makeCustomer(['first_name' => 'سارة', 'last_name' => 'حداد']), ['HONEY-05-500' => 1]);
    }

    private function message(): SupportMessage
    {
        return SupportMessage::create(['reference' => 'MSG-' . uniqid(), 'idempotency_key' => uniqid('', true), 'full_name' => 'ليلى', 'email' => 'laila@test.local', 'inquiry_type' => 'general', 'subject' => 'وين طلبي؟', 'message' => 'نص']);
    }

    private function supply(): SupplyOrder
    {
        $supplier = Supplier::firstOrCreate(['name' => 'منحلة رقم 1'], ['phone' => '0933111222', 'is_active' => true]);
        $variant = $this->variant('HONEY-05-500');
        SupplierPrice::updateOrCreate(['supplier_id' => $supplier->id, 'product_variant_id' => $variant->id], ['unit_price' => 1000]);
        $id = app(AdminSuppliers::class)->place($supplier->id, [$variant->id => ['quantity' => 24, 'price' => 1000.0]], null, $this->admin);

        return SupplyOrder::with('items')->findOrFail($id);
    }

    private function answer(SupplyOrder $order, string $answer, ?int $price = null): void
    {
        $this->post("/supplier/{$order->supplier->token}/answer/{$order->id}", ['answers' => [$order->items[0]->id => ['answer' => $answer, 'price' => $price]]])->assertSessionHasNoErrors();
    }

    public function test_four_things_ring_and_each_says_why(): void
    {
        $order = $this->order();
        $supply = $this->supply();
        $this->answer($supply, 'agreed');
        $profile = $this->makeBusiness('merchant', 'pending')->businessProfile;
        $message = $this->message();

        $news = $this->news();
        $this->assertEqualsCanonicalizing(["order-{$order->id}", "supply-{$supply->id}", "business-{$profile->id}", "message-{$message->id}"], array_keys(array_filter($news, fn ($n) => $n['rings'] && $n['new'])));
        $this->assertStringContainsString('طلب جديد', $news["order-{$order->id}"]['title']);
        $this->assertStringContainsString('سارة حداد، دمشق، ', $news["order-{$order->id}"]['text']);
        $this->assertSame('جواب من منحلة رقم 1', $news["supply-{$supply->id}"]['title']);
        $this->assertStringContainsString('وافق على الطلبية', $news["supply-{$supply->id}"]['text']);
        $this->assertSame('تاجر جديد بدو موافقة', $news["business-{$profile->id}"]['title']);
        $this->assertSame(['رسالة من ليلى', 'وين طلبي؟'], [$news["message-{$message->id}"]['title'], $news["message-{$message->id}"]['text']]);

        // كل رابط يفتح صفحته، والقائمة في كل صفحة
        $html = $this->actingAs($this->admin)->get('/admin')->assertOk()->getContent();
        $this->assertMatchesRegularExpression('/id="bell-count"\s*>4</', $html);
        foreach ($news as $n) {
            $this->assertMatchesRegularExpression('/data-key="' . $n['key'] . '"\s+data-ring="' . ($n['kind'] === 'order' ? 'order' : 'other') . '"/', $html);
            $this->get($n['url'])->assertOk()->assertSee('data-panel="' . explode('-', $n['key'])[1] . '"', false);
        }
    }

    public function test_handled_things_stop_waiting_but_stay_in_the_list(): void
    {
        $order = $this->order();
        $message = $this->message();
        $business = $this->makeBusiness('pharmacist', 'pending')->businessProfile;
        $supply = $this->supply();
        $this->answer($supply, 'other_price', 1100);
        $this->assertStringContainsString('بدو موافقتك', $this->news()["supply-{$supply->id}"]['text']);

        app(OrderService::class)->setStatus($order->id, 'preparing');
        $message->update(['status' => 'done']);
        $business->update(['approval_status' => 'approved']);
        app(AdminSuppliers::class)->accept($supply->id);
        $news = $this->news();
        $this->assertCount(4, $news);
        $this->assertSame([], array_filter($news, fn ($n) => $n['new'] || $n['rings']));
        $this->assertStringNotContainsString('بدو موافقتك', $news["supply-{$supply->id}"]['text']);
    }

    public function test_reading_is_remembered_for_each_admin(): void
    {
        $one = "order-{$this->order()->id}";
        $two = "message-{$this->message()->id}";
        $other = $this->makeAdmin();

        $this->actingAs($this->admin)->post('/admin/news/read', ['keys' => [$one]])->assertNoContent();
        $this->assertSame([false, true], [$this->news()[$one]['new'], $this->news()[$two]['new']]);
        $this->assertFalse($this->news()[$one]['rings']);
        $this->assertTrue($this->news($other)[$one]['new']);
        $this->postJson('/admin/news/read', ['keys' => ['<b>']])->assertUnprocessable();
        $this->postJson('/admin/news/read', [])->assertUnprocessable();
        $this->actingAs($this->makeCustomer())->post('/admin/news/read', ['keys' => [$one]])->assertForbidden();
    }

    public function test_old_things_are_listed_without_a_ring(): void
    {
        $key = "order-{$this->order()->id}";
        $this->travel(13)->hours();
        $this->assertSame([true, false], [$this->news()[$key]['new'], $this->news()[$key]['rings']]);
        $this->travel(8)->days();
        $this->assertSame([false, false], [$this->news()[$key]['new'], $this->news()[$key]['rings']]);
    }

    public function test_cancelled_is_only_written_and_the_couriers_moves_ring_softly(): void
    {
        [$cancelled, $delivered, $mine] = [$this->order(), $this->order(), $this->order()];
        $this->actingAs($cancelled->user)->post("/account/orders/{$cancelled->id}/cancel");
        $this->assertSame('cancelled', $cancelled->fresh()->order_status);
        $orders = app(OrderService::class);
        $orders->setStatus($delivered->id, 'out_for_delivery', 'courier');
        $orders->setStatus($delivered->id, 'delivered', 'courier');
        $orders->setStatus($mine->id, 'cancelled', 'store: كتبه الأدمن');

        $news = $this->news();
        $this->assertStringContainsString('سارة حداد لغاه', $news["cancelled-{$cancelled->id}"]['text']);
        $this->assertStringContainsString('وصل الطلب', $news["delivered-{$delivered->id}"]['title']);
        $this->assertArrayNotHasKey("cancelled-{$mine->id}", $news);   // ما فعله الأدمن بنفسه ليس خبراً
        $this->assertStringContainsString('بلّش توصيل الطلب', $news["started-{$delivered->id}"]['title']);
        $soft = ["delivered-{$delivered->id}", "started-{$delivered->id}"];
        $this->assertEqualsCanonicalizing($soft, array_keys(array_filter($news, fn ($n) => $n['rings'])));
        $this->assertSame(['soft', 'soft', null], [$news[$soft[0]]['tone'], $news[$soft[1]]['tone'], $news["cancelled-{$cancelled->id}"]['tone']]);
        $this->assertSame([], array_filter($news, fn ($n) => $n['new']));   // للعلم: لا تُعدّ على الجرس
        $this->assertMatchesRegularExpression('/id="bell-count"\s+hidden>0</', $this->actingAs($this->admin)->get('/admin')->getContent());

        $this->travel(16)->minutes();   // فتح اللوحة بعدها: ما عاد خبراً
        $this->assertSame([], array_filter($this->news(), fn ($n) => $n['rings']));
    }

    public function test_business_rings_again_only_when_the_owner_comes_back(): void
    {
        $user = $this->makeBusiness('merchant', 'pending');
        $id = $user->businessProfile->id;
        $ringing = fn () => array_keys(array_filter($this->news(), fn ($n) => $n['rings']));
        $decide = function (string $decision) use ($id) {
            $service = app(AdminBusiness::class);
            $service->decide($id, $decision, $service->find($id)['seen'], 'صورة أوضح لو سمحت', $this->admin);
        };
        $this->assertSame(["business-{$id}"], $ringing());

        $decide('ask');
        $this->assertSame([], $ringing());
        $this->assertSame('تاجر جديد', $this->news()["business-{$id}"]['title']);   // ما عاد ناطر موافقة
        $this->actingAs($user)->post('/account/business', ['reference_number' => 'N-1'])->assertSessionHasNoErrors();
        $this->assertSame(["business-{$id}-r1"], $ringing());
        $this->assertSame('رد من نشاط تجربة', $this->news()["business-{$id}-r1"]['title']);

        $decide('reject');
        $this->assertSame([], $ringing());
        BusinessProfile::find($id)->backToReview()->save();   // عدّل ملفه من التطبيق
        $this->assertSame(["business-{$id}-e3"], $ringing());
        $this->actingAs($this->admin)->post('/admin/news/read', ['keys' => $ringing()])->assertNoContent();
        $this->assertSame([], $ringing());
    }
}
