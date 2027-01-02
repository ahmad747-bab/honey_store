<?php

namespace Tests\Feature;

use App\Models\AppDevice;
use App\Models\BusinessProfile;
use App\Models\Offer;
use App\Models\SupportMessage;
use App\Models\User;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** قسم الأدمن في التطبيق: نفس منطق لوحة الموقع عبر /app/api/admin */
class AdminAppTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok', 'id' => 'x']]])]);
        $this->admin = $this->makeAdmin();
    }

    private function as(User $user): static
    {
        $this->app['auth']->forgetGuards();
        Sanctum::actingAs($user);

        return $this;
    }

    private function phone(User $user): void
    {
        AppDevice::create(['user_id' => $user->id, 'channel' => AppDevice::EXPO, 'address' => 'ExponentPushToken[' . $user->id . ']', 'address_hash' => hash('sha256', (string) $user->id), 'locale' => 'ar']);
    }

    public function test_only_an_active_admin_gets_in(): void
    {
        $urls = ['home', 'orders', 'orders/1', 'orders/waiting', 'business', 'business/1', 'products', 'products/1', 'offers', 'offers/1', 'messages', 'messages/1'];
        foreach ($urls as $url) {
            $this->getJson("/app/api/admin/{$url}")->assertUnauthorized();
        }
        foreach ([$this->makeCustomer(), $this->makeCustomer(['role' => 'courier']), $this->makeBusiness(), $this->makeCustomer(['role' => 'admin', 'is_active' => false])] as $user) {
            $this->as($user);
            foreach ($urls as $url) {
                $this->getJson("/app/api/admin/{$url}")->assertForbidden();
            }
            foreach (['orders/1/advance', 'orders/prepare-all', 'products/1/sizes', 'business/1/decide', 'offers/1/stop', 'messages/1/reply'] as $url) {
                $this->postJson("/app/api/admin/{$url}")->assertForbidden();
            }
        }
        $this->as($this->admin)->getJson('/app/api/auth/me')->assertJsonPath('user.accountType', 'admin');
    }

    public function test_home_and_order_journey(): void
    {
        $courier = $this->makeCustomer(['role' => 'courier', 'first_name' => 'سامر']);
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 2]);
        $this->as($this->admin);
        $home = $this->getJson('/app/api/admin/home')->assertOk()->json();
        $this->assertSame([$order->id, 1, 'pending'], [$home['newest'], $home['today']['orders'], $home['desk'][0]['status']]);
        $this->assertCount(7, $home['week']);

        $this->getJson('/app/api/admin/orders?status=pending')->assertOk()->assertJsonPath('items.0.id', $order->id)->assertJsonPath('counts.pending', 1)->assertJsonPath('more', false);
        $this->getJson("/app/api/admin/orders/{$order->id}")->assertOk()->assertJsonPath('next', 'preparing')->assertJsonPath('couriers.0.id', $courier->id)->assertJsonPath('lines.0.qty', 2);
        $this->getJson('/app/api/admin/orders/999999')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');

        $go = fn (string $from, array $more = []) => $this->postJson("/app/api/admin/orders/{$order->id}/advance", ['from' => $from] + $more);
        $go('pending')->assertOk()->assertJsonPath('done', "الطلب #{$order->id} صار قيد التجهيز.");
        $go('pending')->assertUnprocessable()->assertJsonPath('code', 'VALIDATION_ERROR');   // شاشة قديمة
        $go('preparing')->assertUnprocessable()->assertJsonPath('message', 'اختار المندوب أول.');
        $go('preparing', ['courier' => $courier->id])->assertOk();
        $go('out_for_delivery')->assertOk();
        $this->assertSame(['delivered', 'paid'], [$order->fresh()->order_status, $order->payment->fresh()->status]);
    }

    public function test_prepare_all_payment_and_cancel(): void
    {
        $cash = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);
        $sham = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1], ['payment_method' => 'sham_cash']);
        $this->as($this->admin);
        $this->getJson('/app/api/admin/orders/waiting')->assertOk()->assertJsonCount(1, 'ready')->assertJsonPath('ready.0.id', $cash->id)->assertJsonPath('aside.0.id', $sham->id);
        $this->postJson('/app/api/admin/orders/prepare-all', ['ids' => [$cash->id, $sham->id]])->assertOk();
        $this->assertSame(['preparing', 'pending'], [$cash->fresh()->order_status, $sham->fresh()->order_status]);
        $this->postJson("/app/api/admin/orders/{$sham->id}/payment")->assertOk();
        $this->assertSame('paid', $sham->payment->fresh()->status);
        $this->postJson("/app/api/admin/orders/{$sham->id}/cancel", ['from' => 'pending', 'reason' => 'شي مو بالقائمة'])->assertUnprocessable();
        $this->postJson("/app/api/admin/orders/{$sham->id}/cancel", ['from' => 'pending', 'reason' => 'الزبون غيّر رأيه'])->assertOk();
        $this->assertSame(['cancelled', 'paid'], [$sham->fresh()->order_status, $sham->payment->fresh()->status]);

        // المبلغ لازم يرجع: بمكتب الأدمن وبالقائمة، وكبسة وحدة تسجّل إنه رجع
        $this->assertContains(['key' => 'refund', 'count' => 1, 'label' => 'طلبات ملغاة لازم ترجّع مصاريها', 'status' => 'refund'], $this->getJson('/app/api/admin/home')->json('desk'));
        $this->getJson('/app/api/admin/orders?status=refund')->assertOk()->assertJsonPath('items.0.id', $sham->id)->assertJsonPath('items.0.refund', 'owed')->assertJsonPath('counts.refund', 1);
        $this->postJson("/app/api/admin/orders/{$cash->id}/refund")->assertUnprocessable();
        $this->postJson("/app/api/admin/orders/{$sham->id}/refund")->assertOk();
        $this->assertSame('refunded', $sham->payment->fresh()->status);
        $this->getJson("/app/api/admin/orders/{$sham->id}")->assertJsonPath('refund', null)->assertJsonPath('payment', 'refunded');
    }

    public function test_unpaid_transfer_leaves_the_store_only_when_the_admin_says_so(): void
    {
        $sham = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1], ['payment_method' => 'sham_cash']);
        $courier = $this->makeCustomer(['role' => 'courier']);
        $this->as($this->admin);
        $this->postJson("/app/api/admin/orders/{$sham->id}/advance", ['from' => 'pending'])->assertOk();
        $this->postJson("/app/api/admin/orders/{$sham->id}/advance", ['from' => 'preparing', 'courier' => $courier->id])->assertUnprocessable()->assertJsonPath('message', fn ($m) => str_contains($m, 'ما تأكدت'));
        $this->assertSame('preparing', $sham->fresh()->order_status);
        $this->postJson("/app/api/admin/orders/{$sham->id}/advance", ['from' => 'preparing', 'courier' => $courier->id, 'unpaid' => true])->assertOk();
        $this->assertSame(['out_for_delivery', 'pending'], [$sham->fresh()->order_status, $sham->payment->fresh()->status]);
    }

    public function test_business_file_with_a_private_licence_link(): void
    {
        Storage::fake('local');
        $user = $this->makeBusiness('pharmacist', 'pending');
        $profile = BusinessProfile::where('user_id', $user->id)->first();
        Storage::disk('local')->put('licenses/x.png', 'png-bytes');
        $profile->update(['license_document_url' => 'licenses/x.png', 'reference_number' => 'SY-77', 'application' => ['license' => ['mime' => 'image/png', 'name' => 'x.png']]]);
        $this->as($this->admin);
        $this->getJson('/app/api/admin/business?status=pending')->assertOk()->assertJsonPath('items.0.id', $profile->id);
        $file = $this->getJson("/app/api/admin/business/{$profile->id}")->assertOk()->json();
        $this->app['auth']->forgetGuards();
        $this->get($file['license']['url'])->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->get(strtok($file['license']['url'], '?'))->assertForbidden();
        $this->travel(11)->minutes();
        $this->get($file['license']['url'])->assertForbidden();

        $this->as($this->admin);
        $decide = fn (array $d) => $this->postJson("/app/api/admin/business/{$profile->id}/decide", $d + ['seen' => $file['seen']]);
        $decide(['decision' => 'reject'])->assertUnprocessable();
        $decide(['decision' => 'approve', 'seen' => 'old'])->assertUnprocessable();
        $decide(['decision' => 'approve'])->assertOk();
        $this->assertSame('approved', $profile->fresh()->approval_status);
    }

    public function test_products_offers_and_messages(): void
    {
        $this->as($this->admin);
        $v = $this->variant('HONEY-05-500');
        $this->getJson('/app/api/admin/products?q=' . urlencode('سدر'))->assertOk()->assertJsonStructure(['items' => [['id', 'name', 'stock']], 'counts']);
        $row = ['price' => 1111, 'stock' => 9, 'was' => $v->stock_quantity, 'cost' => null, 'active' => true];
        $this->postJson("/app/api/admin/products/{$v->product_id}/sizes", ['sizes' => [$v->id => ['price' => 'x'] + $row]])->assertUnprocessable();
        $this->postJson("/app/api/admin/products/{$v->product_id}/sizes", ['sizes' => [$v->id => $row]])->assertOk();
        $this->assertSame([1111.0, 9], [(float) $v->fresh()->base_price, $v->fresh()->stock_quantity]);
        $this->postJson("/app/api/admin/products/{$v->product_id}/show", ['visible' => false])->assertOk();
        $this->assertFalse($v->product->fresh()->is_active);
        $this->postJson("/app/api/admin/products/{$v->product_id}/show", ['visible' => true])->assertOk();

        $offer = Offer::create(['product_id' => $v->product_id, 'discount_type' => 'percent', 'discount_value' => 10, 'starts_at' => now(), 'is_active' => true]);
        $this->getJson('/app/api/admin/offers')->assertOk()->assertJsonFragment(['id' => $offer->id]);
        $this->getJson("/app/api/admin/offers/{$offer->id}")->assertOk()->assertJsonPath('state', 'running');
        $this->postJson("/app/api/admin/offers/{$offer->id}/stop")->assertOk();
        $this->assertFalse($offer->fresh()->is_active);
        $this->postJson("/app/api/admin/offers/{$offer->id}/restart")->assertOk();

        $m = SupportMessage::create(['reference' => 'MSG-1', 'idempotency_key' => 'k1', 'full_name' => 'ليلى', 'email' => 'l@test.local', 'inquiry_type' => 'general', 'subject' => 'سؤال', 'message' => 'مرحبا']);
        $this->getJson('/app/api/admin/messages')->assertOk()->assertJsonPath('items.0.id', $m->id);
        $this->postJson("/app/api/admin/messages/{$m->id}/reply", ['reply' => 'أهلاً'])->assertOk();
        $this->assertSame('done', $m->fresh()->status);
    }

    public function test_new_order_rings_the_admin_phone_only(): void
    {
        $customer = $this->makeCustomer(['first_name' => 'رنا']);
        array_map(fn ($u) => $this->phone($u), [$this->admin, $customer, $this->makeCustomer(['role' => 'admin', 'is_active' => false])]);
        $order = $this->placeOrder($customer, ['HONEY-05-500' => 1]);
        $this->app->make(DeferredCallbackCollection::class)->invoke();
        Http::assertSentCount(1);
        Http::assertSent(function ($request) use ($order) {
            $sent = json_encode($request->data(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            return substr_count($sent, 'ExponentPushToken') === 1 && str_contains($sent, "[{$this->admin->id}]") && str_contains($sent, "طلب جديد #{$order->id}") && str_contains($sent, "/admin-orders?order={$order->id}");
        });
    }
}
