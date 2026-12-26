<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Services\Admin\AdminNews;
use App\Services\MobileApp\AppId;
use App\Services\Store\ShamCash;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** الدفع بشام كاش: حساب المتجر، تحويل الزبون من الموقع والتطبيق، وجواب الأدمن */
class ShamCashTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = $this->makeAdmin();
        $this->customer = $this->makeCustomer();
    }

    private function order(string $method = 'sham_cash', ?User $customer = null): Order
    {
        return $this->placeOrder($customer ?? $this->customer, ['HONEY-05-500' => 2], ['payment_method' => $method]);
    }

    private function account(): void
    {
        $this->actingAs($this->admin)->post('/admin/sham-cash', [
            'name' => 'متجر التجربة', 'number' => '1111 2222 3333 4444', 'address' => 'abc123def', 'qr' => UploadedFile::fake()->image('qr.png', 300, 300),
        ])->assertSessionHasNoErrors()->assertSessionHas('done');
    }

    private function pay(Order $order, array $data)
    {
        return $this->actingAs($this->customer)->post("/account/orders/{$order->id}/pay", $data);
    }

    public function test_admin_sets_the_account_and_the_customer_sees_it(): void
    {
        $order = $this->order();
        $this->actingAs($this->customer)->get("/account/orders/{$order->id}/pay")->assertOk()->assertSee('اطلب الحساب على واتساب')->assertDontSee('رقم الحساب');
        $this->get('/sham-cash/qr')->assertNotFound();

        $this->account();
        $this->get('/admin/sham-cash')->assertOk()->assertSee('1111 2222 3333 4444')->assertSee('abc123def');
        $this->actingAs($this->customer)->get("/account/orders/{$order->id}/pay")->assertOk()
            ->assertSee('1111 2222 3333 4444')->assertSee('data-copy="1111222233334444"', false)->assertSee('abc123def')->assertSee('متجر التجربة')->assertSee('/sham-cash/qr?v=', false)
            ->assertSee(number_format((float) $order->total_price));
        $this->get('/sham-cash/qr')->assertOk()->assertHeader('Content-Type', 'image/png');

        // تعديل الرقم وحده يُبقي الباركود
        $this->actingAs($this->admin)->post('/admin/sham-cash', ['name' => 'متجر التجربة', 'number' => '5555'])->assertSessionHasNoErrors();
        $this->get('/sham-cash/qr')->assertOk();
        // وصورة جديدة تمسح القديمة
        $this->account();
        $this->assertCount(1, Storage::disk('local')->files('sham-cash'));
    }

    public function test_only_the_admin_changes_the_account(): void
    {
        $this->actingAs($this->customer)->get('/admin/sham-cash')->assertForbidden();
        $this->post('/admin/sham-cash', ['name' => 'x', 'number' => '1'])->assertForbidden();
        $this->assertNull(app(ShamCash::class)->account());
        $this->actingAs($this->admin)->post('/admin/sham-cash', ['name' => 'x', 'number' => '1', 'qr' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')])->assertSessionHasErrors('qr');
    }

    public function test_customer_sends_the_number_and_the_admin_confirms_it(): void
    {
        $order = $this->order();
        $this->pay($order, [])->assertSessionHasErrors('number');
        $this->pay($order, ['number' => '٩٨٧٦٥'])->assertSessionHas('flash');

        $payment = $order->payment()->first();
        $this->assertSame(['98765', 'pending'], [$payment->transaction_ref, $payment->status]);   // الإرسال وحده لا يجعله مدفوعاً
        $this->get("/account/orders/{$order->id}/pay")->assertSee('وصلنا تحويلك')->assertSee('98765');
        $this->get('/account/orders')->assertSee('وصلنا تحويلك، ونتأكد منه');

        $news = collect(app(AdminNews::class)->list($this->admin))->firstWhere('kind', 'payment');
        $this->assertTrue($news['new'] && $news['rings']);
        $this->actingAs($this->admin)->post('/admin/news/read', ['keys' => [$news['key']]])->assertNoContent();
        $this->assertFalse(collect(app(AdminNews::class)->list($this->admin))->firstWhere('kind', 'payment')['new']);

        $this->get("/admin/orders?order={$order->id}")->assertOk()->assertSee('98765')->assertSee('ما لقيت التحويل');
        $this->post("/admin/orders/{$order->id}/payment")->assertSessionHasNoErrors();
        $this->assertSame('paid', $payment->fresh()->status);
        $this->actingAs($this->customer)->get("/account/orders/{$order->id}/pay")->assertSee('وصلتنا دفعتك');
        $this->pay($order, ['number' => '1'])->assertSessionHas('flash_error');   // بعد التأكيد ما بيتغيّر
        $this->assertSame('98765', $payment->fresh()->transaction_ref);
    }

    public function test_admin_does_not_find_the_transfer_and_the_customer_sends_it_again(): void
    {
        $order = $this->order();
        $this->actingAs($this->admin)->post("/admin/orders/{$order->id}/payment/not-found")->assertSessionHasErrors('order');   // ما بعت شي لسا
        $this->pay($order, ['number' => '111'])->assertSessionHas('flash');
        $first = collect(app(AdminNews::class)->list($this->admin))->firstWhere('kind', 'payment')['key'];
        $this->actingAs($this->admin)->post("/admin/orders/{$order->id}/payment/not-found")->assertSessionHasNoErrors();
        $this->get("/admin/orders?order={$order->id}")->assertSee('ما لقيت تحويله');
        $this->actingAs($this->customer)->get("/account/orders/{$order->id}/pay")->assertSee('لم نجد تحويلك');

        $this->travel(1)->minutes();
        $this->pay($order, ['receipt' => UploadedFile::fake()->image('r.jpg')])->assertSessionHas('flash');
        $payment = $order->payment()->first();
        $this->assertNull($payment->not_found_at);
        $this->assertNotSame($first, collect(app(AdminNews::class)->list($this->admin))->firstWhere('kind', 'payment')['key']);   // يرن من جديد
    }

    public function test_receipt_is_private_and_replaced(): void
    {
        $order = $this->order();
        $this->pay($order, ['receipt' => UploadedFile::fake()->create('v.exe', 10)])->assertSessionHasErrors('receipt');
        $this->pay($order, ['receipt' => UploadedFile::fake()->image('a.png')]);
        $this->pay($order, ['receipt' => UploadedFile::fake()->image('b.png')]);
        $this->assertCount(1, Storage::disk('local')->files('sham-cash/receipts'));
        $this->get("/admin/orders/{$order->id}/receipt")->assertForbidden();
        $this->actingAs($this->admin)->get("/admin/orders/{$order->id}/receipt")->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->get("/admin/orders/{$order->id}")->assertNotFound();
    }

    public function test_other_orders_have_nothing_to_pay(): void
    {
        $cash = $this->order('cash_on_delivery');
        $this->actingAs($this->customer)->get("/account/orders/{$cash->id}/pay")->assertRedirect();
        $this->pay($cash, ['number' => '1'])->assertSessionHas('flash_error');
        $theirs = $this->order('sham_cash', $this->makeCustomer());
        $this->actingAs($this->customer)->get("/account/orders/{$theirs->id}/pay")->assertNotFound();
        $this->pay($theirs, ['number' => '1'])->assertSessionHas('flash_error');
        $this->assertNull($theirs->payment()->first()->sent_at);
        $gone = $this->order();
        $this->actingAs($this->customer)->post("/account/orders/{$gone->id}/cancel");
        $this->pay($gone, ['number' => '1'])->assertSessionHas('flash_error');
    }

    public function test_checkout_answer_carries_the_pay_page(): void
    {
        $body = ['address_id' => $this->order()->address_id, 'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]]];
        $this->actingAs($this->customer)->postJson('/orders', $body + ['payment_method' => 'sham_cash'])->assertCreated()
            ->assertJsonPath('order.pay_url', route('account.orders.pay', Order::max('id')));
        $this->postJson('/orders', $body + ['payment_method' => 'cash_on_delivery'])->assertCreated()->assertJsonPath('order.pay_url', null);
    }

    public function test_the_app_pays_and_the_admin_answers_from_the_app(): void
    {
        $this->account();
        $order = $this->order();
        $id = AppId::encode($order->id);
        $app = ['Accept' => 'application/json'];
        $this->actingAs($this->customer, 'sanctum')->getJson("/app/api/orders/{$id}")->assertOk()
            ->assertJsonPath('shamCash.state', 'due')->assertJsonPath('shamCash.account.number', '1111 2222 3333 4444');
        $this->postJson("/app/api/orders/{$id}/payment", [])->assertStatus(422);
        $this->post("/app/api/orders/{$id}/payment", ['reference' => '777', 'document' => UploadedFile::fake()->image('r.jpg')], $app)->assertOk()
            ->assertJsonPath('shamCash.state', 'sent')->assertJsonPath('shamCash.reference', '777')->assertJsonPath('paymentStatus', 'unpaid');

        $this->actingAs($this->admin, 'sanctum');
        $file = $this->getJson("/app/api/admin/orders/{$order->id}")->assertOk()->assertJsonPath('sent', true)->assertJsonPath('transfer.number', '777')->json();
        $this->get($file['transfer']['receipt']['url'])->assertOk();
        $this->get("/app/api/admin/receipt/{$order->id}")->assertForbidden();
        $this->postJson("/app/api/admin/orders/{$order->id}/payment/not-found")->assertOk();
        $this->assertNotice('payment_not_found', $id);

        $this->actingAs($this->customer, 'sanctum')->postJson("/app/api/orders/{$id}/payment", ['reference' => '778'])->assertOk();
        $this->actingAs($this->admin, 'sanctum')->postJson("/app/api/admin/orders/{$order->id}/payment")->assertOk();
        $this->assertNotice('payment_confirmed', $id);
        $this->actingAs($this->customer, 'sanctum')->getJson("/app/api/orders/{$id}")->assertJsonPath('shamCash.state', 'paid')->assertJsonPath('paymentStatus', 'paid')
            ->assertJsonPath('paymentConfirmedAt', $order->payment()->first()->paid_at->toIso8601ZuluString());
        $this->postJson("/app/api/orders/{$id}/payment", ['reference' => '9'])->assertStatus(409);
    }

    private function assertNotice(string $type, string $orderId): void
    {
        $list = $this->actingAs($this->customer, 'sanctum')->getJson('/app/api/account/notifications')->assertOk()->json('notifications');
        $this->assertContains([$type, $orderId], array_map(fn ($n) => [$n['type'], $n['relatedEntityId']], $list));
        $this->actingAs($this->admin, 'sanctum');
    }
}
