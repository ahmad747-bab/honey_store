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

    public function test_the_admin_is_warned_when_one_transfer_number_comes_with_two_orders(): void
    {
        $first = $this->order();
        $second = $this->order('sham_cash', $other = $this->makeCustomer());
        $warning = 'نفس الرقم مبعوت مع طلب تاني';
        $panel = fn (Order $order) => $this->actingAs($this->admin)->get("/admin/orders?order={$order->id}")->assertOk();

        $this->pay($first, ['number' => 'AB-98 765'])->assertSessionHas('flash');
        $panel($first)->assertDontSee($warning);
        $this->actingAs($this->admin)->post("/admin/orders/{$first->id}/payment")->assertSessionHasNoErrors();

        // نفس الرقم بكتابة مختلفة: الزبون لا يُمنع، والأدمن يعرف أي طلب سبقه
        $this->actingAs($other)->post("/account/orders/{$second->id}/pay", ['number' => 'ab٩٨٧٦٥'])->assertSessionHas('flash');
        $panel($second)->assertSee($warning)->assertSee("الطلب #{$first->id}، {$this->customer->full_name}، مدفوع");
        $panel($first)->assertSee($warning)->assertSee("الطلب #{$second->id}، {$other->full_name}، ما تأكد بعد");
        $this->actingAs($this->admin, 'sanctum')->getJson("/app/api/admin/orders/{$second->id}")->assertOk()
            ->assertJsonPath('transfer.number', "ab98765\n⚠️ نفس الرقم مبعوت كمان مع الطلب #{$first->id} (مدفوع)")->assertJsonPath('transfer.same.0.id', $first->id);

        // قلنا للتاني إنه تحويله ما وصل: ما بقي شي ننبّه عنه، ورقم مختلف ما بينبّه
        $this->post("/admin/orders/{$second->id}/payment/not-found");
        $panel($first)->assertDontSee($warning);
        $this->actingAs($other)->post("/account/orders/{$second->id}/pay", ['number' => 'AB98766']);
        $panel($second)->assertSee('AB98766')->assertDontSee($warning);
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

    // ───────── طلب ملغى ومصاريه ─────────

    private function counts(): array
    {
        return app(\App\Services\Admin\AdminOrders::class)->counts();
    }

    private function news(string $kind): ?array
    {
        return collect(app(AdminNews::class)->list($this->admin))->firstWhere('kind', $kind);
    }

    public function test_the_admin_is_told_to_return_the_money_of_a_cancelled_order(): void
    {
        $order = $this->order();
        $this->pay($order, ['number' => '555']);
        $this->actingAs($this->admin)->post("/admin/orders/{$order->id}/payment");
        $this->actingAs($this->customer)->get('/account/orders')->assertSee('سنعيد إليك المبلغ الذي وصلنا');   // سؤال الإلغاء
        $this->post("/account/orders/{$order->id}/cancel")->assertSessionHas('flash', fn ($f) => str_contains($f['ar'], 'سنعيد إليك 4,200 ليرة') && str_contains($f['en'], 'We will return 4,200 SYP'));
        $this->get('/account/orders')->assertSee('سنعيد إليك 4,200 ليرة على حسابك في شام كاش');

        // الأدمن: رنّة، وسطر بمكتبه، وقائمة خاصة، وبالطلب كم ولمين
        $this->assertSame('paid', $order->payment()->value('status'));
        $this->assertSame(1, $this->counts()['refund']);
        $news = $this->news('refund');
        $this->assertTrue($news['new'] && $news['rings']);
        $this->assertStringContainsString("رجّع 4,200 ليرة لـ{$this->customer->full_name}", $news['title']);
        $this->assertNull($this->news('cancelled'));   // خبر واحد مو اتنين
        $this->actingAs($this->admin)->get('/admin')->assertSee('طلبات ملغاة لازم ترجّع مصاريها');
        $this->get("/admin/orders?status=refund&order={$order->id}")->assertOk()->assertSee('لازم ترجع مصاريها')->assertSee("رجّع 4,200 ليرة لـ{$this->customer->full_name}")->assertSee('رجّعت المبلغ');

        $this->post("/admin/orders/{$order->id}/refund")->assertSessionHas('done');
        $this->post("/admin/orders/{$order->id}/refund")->assertSessionHasErrors('order');
        $payment = $order->payment()->first();
        $this->assertSame('refunded', $payment->status);
        $this->assertNotNull($payment->refunded_at);
        $this->assertSame(0, $this->counts()['refund']);
        $this->assertFalse($this->news('refund')['new']);
        $this->actingAs($this->customer)->get('/account/orders')->assertSee('أعدنا إليك 4,200 ليرة');
        $this->assertNotice('payment_refunded', AppId::encode($order->id));
    }

    public function test_a_transfer_nobody_checked_before_the_cancel_is_still_checked(): void
    {
        [$came, $never] = [$this->order(), $this->order()];
        foreach ([$came, $never] as $order) {
            $this->pay($order, ['number' => '700']);
            $this->actingAs($this->customer)->post("/account/orders/{$order->id}/cancel")->assertSessionHas('flash', fn ($f) => str_contains($f['ar'], 'نتأكد من تحويلك'));
        }
        $this->assertSame([2, 0], [$this->counts()['refund'], $this->counts()['unpaid']]);
        $this->assertFalse($this->news('payment')['new']);   // ما بيرن مرتين
        $this->assertTrue($this->news('refund')['rings']);
        $this->actingAs($this->admin)->get("/admin/orders?order={$came->id}")->assertSee('700')->assertSee('شيّك إذا وصلك 4,200 ليرة')->assertSee('وصل ورجّعته')->assertSee('ما وصل شي');

        $this->post("/admin/orders/{$came->id}/refund")->assertSessionHas('done');
        $this->post("/admin/orders/{$never->id}/payment/not-found")->assertSessionHas('done');
        $this->assertSame(['refunded', 'failed', 0], [$came->payment()->value('status'), $never->payment()->value('status'), $this->counts()['refund']]);
        $this->actingAs($this->customer)->get('/account/orders')->assertSee('أعدنا إليك')->assertSee('لم نجد تحويلاً لهذا الطلب');
        $this->assertNotice('payment_not_found', AppId::encode($never->id));

        // طلب ما حوّل حدا عليه: ينلغى عادي بلا مصاري
        $this->travel(61)->seconds();   // 5 عمليات طلب بالدقيقة لكل زبون
        $plain = $this->order();
        $this->actingAs($this->customer)->post("/account/orders/{$plain->id}/cancel")->assertSessionHas('flash', ['ar' => "تم إلغاء الطلب #{$plain->id}.", 'en' => "Order #{$plain->id} was cancelled."]);
        $this->assertSame(['failed', 0], [$plain->payment()->value('status'), $this->counts()['refund']]);
    }

    // ───────── «طلبك مدفوع» ─────────

    public function test_an_unpaid_order_is_never_called_paid_and_does_not_leave_without_asking(): void
    {
        $order = $this->order();
        $courier = $this->makeCustomer(['role' => 'courier'])->fresh();
        $step = fn (array $data) => $this->actingAs($this->admin)->post("/admin/orders/{$order->id}/advance", $data);
        $step(['from' => 'pending', 'unpaid' => 1])->assertSessionHas('done');
        $this->post("/admin/orders/{$order->id}/courier", ['courier' => $courier->id])->assertSessionHas('done');

        // لا يطلع من المتجر بلا سؤال: لا من الطلب، ولا مع مجموعة، ولا بإيد المندوب
        $this->get("/admin/orders?order={$order->id}")->assertSee('ما بياخد منه كاش')->assertSee('وصلت الدفعة، سلّمه للمندوب')->assertSee('سلّمه للمندوب والدفعة بعدين');
        $step(['from' => 'preparing', 'courier' => $courier->id])->assertSessionHasErrors('order');
        $this->post('/admin/orders/bulk', ['action' => 'handover', 'ids' => [$order->id], 'courier' => $courier->id])->assertSessionHasErrors('order');
        $page = "/courier/{$courier->courier_token}";
        $this->get($page)->assertOk()->assertSee('دفعته ما تأكدت لسا')->assertDontSee('استلمته وبلّشت التوصيل');
        $this->postJson("{$page}/{$order->delivery->id}/start", ['share' => false])->assertStatus(409);
        $this->assertSame('preparing', $order->fresh()->order_status);

        $step(['from' => 'preparing', 'courier' => $courier->id, 'unpaid' => 1])->assertSessionHas('done');
        $order->delivery()->update(['delivery_status' => 'arrived']);
        $says = fn () => app(\App\Services\Delivery\OrderTracking::class)->live($order->delivery->track_token)['text'];
        $this->assertStringContainsString('بقي أن تحوّل 4,200 ليرة', $says()['ar']);
        $this->pay($order, ['number' => '1']);
        $this->assertStringContainsString('نتأكد منه', $says()['ar']);

        // وصل للزبون ودفعته لسا ناطرة: زر التأكيد يبقى موجود
        $step(['from' => 'out_for_delivery'])->assertSessionHas('done');
        $this->assertSame(1, $this->counts()['unpaid']);
        $this->get("/admin/orders?order={$order->id}")->assertSee('وصلت دفعة شام كاش')->assertSee('ما لقيت التحويل');
        $this->post("/admin/orders/{$order->id}/payment")->assertSessionHas('done');
        $order->update(['order_status' => 'out_for_delivery']);
        $order->delivery()->update(['delivery_status' => 'arrived']);
        $this->assertSame('طلبك مدفوع، ما عليك إلا استلامه.', $says()['ar']);
    }

    // ───────── المهلة ─────────

    public function test_orders_nobody_paid_are_cancelled_after_a_day(): void
    {
        $before = $this->variant('HONEY-05-500')->stock_quantity;
        [$forgotten, $sent, $cash] = [$this->order(), $this->order(), $this->order('cash_on_delivery')];
        $this->pay($sent, ['number' => '8']);
        $this->actingAs($this->customer)->get("/account/orders/{$forgotten->id}/pay")->assertSee('وإلا يُلغى الطلب تلقائياً');

        $this->travel(23)->hours();
        $this->assertSame(0, app(\App\Services\Store\Contracts\OrderService::class)->cancelUnpaid());
        $this->travel(61)->minutes();
        $this->actingAs($this->admin)->get('/admin')->assertOk();
        $this->assertSame(['cancelled', 'pending', 'pending'], [$forgotten->fresh()->order_status, $sent->fresh()->order_status, $cash->fresh()->order_status]);
        $this->assertSame($before - 4, $this->variant('HONEY-05-500')->stock_quantity);   // رجعت قطعتيه للمخزون
        $this->assertSame(0, $this->counts()['refund']);

        $this->get("/admin/orders?order={$forgotten->id}")->assertSee('ما وصل تحويل شام كاش خلال 24 ساعة')->assertSee('لحاله');
        $news = $this->news('cancelled');
        $this->assertFalse($news['new'] || $news['rings']);
        $this->assertStringContainsString('ما وصل تحويل شام كاش', $news['text']);
        $this->actingAs($this->customer)->get('/account/orders')->assertSee('لم يصلنا تحويل شام كاش خلال 24 ساعة');
        $this->get(route('track.page', $forgotten->delivery->track_token))->assertSee('لم يصلنا تحويل شام كاش خلال 24 ساعة');
        $list = $this->actingAs($this->customer, 'sanctum')->getJson('/app/api/account/notifications')->json('notifications');
        $this->assertStringContainsString('لم يصلنا تحويل', collect($list)->firstWhere('type', 'order_cancelled')['bodyAr']);
    }

    public function test_a_transfer_that_was_not_found_gets_a_new_day_and_a_new_order_frees_the_stock(): void
    {
        $order = $this->order();
        $this->pay($order, ['number' => '8']);
        $this->travel(30)->hours();
        $this->actingAs($this->admin)->post("/admin/orders/{$order->id}/payment/not-found")->assertSessionHas('done');
        $orders = app(\App\Services\Store\Contracts\OrderService::class);
        $this->assertSame(0, $orders->cancelUnpaid());
        $this->travel(23)->hours();
        $this->assertSame(0, $orders->cancelUnpaid());

        // آخر قطع بالمخزون محجوزة لطلب ما اندفع: زبون جديد يقدر يشتريها بعد المهلة
        $this->variant('HONEY-05-500')->update(['stock_quantity' => 0]);
        $this->travel(2)->hours();
        $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 2]);
        $this->assertSame('cancelled', $order->fresh()->order_status);
        $this->assertSame(0, $this->variant('HONEY-05-500')->stock_quantity);
    }

    public function test_the_app_hears_the_deadline_the_refund_and_the_limit(): void
    {
        $order = $this->order();
        $id = AppId::encode($order->id);
        $this->actingAs($this->customer, 'sanctum')->getJson("/app/api/orders/{$id}")->assertOk()
            ->assertJsonPath('payBefore', $order->created_at->addDay()->toIso8601ZuluString())->assertJsonPath('refundState', null)
            ->assertJsonPath('paymentNoteAr', fn ($t) => str_starts_with($t, 'حوّل المبلغ قبل الساعة'))->assertJsonPath('paymentNoteEn', fn ($t) => str_starts_with($t, 'Please send the amount before'));
        $order->payment()->update(['status' => 'paid', 'paid_at' => now()]);
        $this->postJson("/app/api/orders/{$id}/cancel")->assertOk()->assertJsonPath('refundState', 'owed')->assertJsonPath('payBefore', null)->assertJsonPath('paymentNoteAr', 'سنعيد إليك 4,200 ليرة على حسابك في شام كاش.');

        $this->getJson("/app/api/orders/{$id}/tracking")->assertOk()->assertJsonPath('paymentNoteAr', 'سنعيد إليك 4,200 ليرة على حسابك في شام كاش.');

        $variant = $this->variant('HONEY-05-500')->id;
        $this->postJson('/app/api/cart/items', ['productId' => AppId::encode($variant), 'quantity' => 31])->assertSuccessful();
        $this->postJson('/app/api/orders', ['addressId' => AppId::encode($order->address_id), 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => 'limit-1', 'acceptPriceChanges' => true], ['Accept-Language' => 'ar'])
            ->assertStatus(409)->assertJsonPath('code', 'ORDER_LIMIT')->assertJsonPath('message', fn ($m) => str_contains($m, '30 قطعة'));
    }

    private function assertNotice(string $type, string $orderId): void
    {
        $list = $this->actingAs($this->customer, 'sanctum')->getJson('/app/api/account/notifications')->assertOk()->json('notifications');
        $this->assertContains([$type, $orderId], array_map(fn ($n) => [$n['type'], $n['relatedEntityId']], $list));
        $this->actingAs($this->admin, 'sanctum');
    }
}
