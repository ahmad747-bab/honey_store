<?php

namespace Tests\Feature;

use App\Models\AppDevice;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\MobileApp\AppNotifications;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: رسائل الزبائن والرد عليها */
class AdminMessagesTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
    }

    private function message(?User $user = null, array $change = []): SupportMessage
    {
        return SupportMessage::create($change + ['user_id' => $user?->id, 'reference' => 'MSG-' . uniqid(), 'idempotency_key' => uniqid('', true), 'full_name' => 'ليلى تجربة', 'email' => 'laila@test.local',
            'inquiry_type' => 'order_issue', 'order_reference' => '#٤٢', 'subject' => 'وين طلبي؟', 'message' => "سطر أول\nسطر تاني"]);
    }

    public function test_admin_only(): void
    {
        $m = $this->message();
        $this->actingAs($this->makeCustomer());
        $this->get('/admin/messages')->assertForbidden();
        $this->post("/admin/messages/{$m->id}/reply", ['reply' => 'مرحبا'])->assertForbidden();
        $this->post("/admin/messages/{$m->id}/mark", ['state' => 'done'])->assertForbidden();
        $this->assertSame('new', $m->fresh()->status);
    }

    public function test_message_from_the_app_is_listed_and_opened(): void
    {
        $this->assertSame('new', $this->message()->fresh()->status);
        $m = SupportMessage::first();
        $this->actingAs($this->admin)->get('/admin/messages')->assertOk()->assertSee('وين طلبي؟')->assertSee('مشكلة بطلب');
        $this->get("/admin/messages?message={$m->id}")->assertOk()->assertSee('سطر تاني')->assertSee('افتح الطلب #42')->assertSee('mailto:laila@test.local', false);
        $this->get('/admin/messages?message=999999')->assertOk()->assertSee('هالرسالة مو موجودة');
        $this->assertSame(1, app(AdminBoard::class)->counts()['messages']);
    }

    public function test_reply_reaches_the_customer_in_the_app(): void
    {
        Http::fake(['exp.host/*' => Http::response(['data' => ['status' => 'ok']])]);
        $customer = $this->makeCustomer();
        AppDevice::create(['user_id' => $customer->id, 'channel' => AppDevice::EXPO, 'address' => 'ExponentPushToken[x]', 'address_hash' => hash('sha256', 'x'), 'locale' => 'ar']);
        $m = $this->message($customer);
        $this->actingAs($this->admin)->post("/admin/messages/{$m->id}/reply", ['reply' => ''])->assertSessionHasErrors('reply');
        $this->post("/admin/messages/{$m->id}/reply", ['reply' => 'طلبك بيوصل اليوم.'])->assertSessionHas('done');
        $this->assertSame(['done', 'طلبك بيوصل اليوم.'], [$m->fresh()->status, $m->fresh()->reply]);

        $notes = fn () => collect(app(AppNotifications::class)->list($customer, null, null, 50)['notifications'])->where('type', 'support_reply')->values();
        $this->assertSame(['طلبك بيوصل اليوم.', null], [$notes()[0]['bodyAr'], $notes()[0]['readAt']]);
        Http::assertSent(fn ($r) => str_contains(json_encode($r->data(), JSON_UNESCAPED_UNICODE), 'طلبك بيوصل اليوم.'));

        // رد ثانٍ على نفس الرسالة = إشعار جديد غير مقروء
        app(AppNotifications::class)->markRead($customer, $notes()[0]['id']);
        $this->travel(5)->seconds();
        $this->post("/admin/messages/{$m->id}/reply", ['reply' => 'وصل؟']);
        $this->assertSame(['وصل؟', null], [$notes()[0]['bodyAr'], $notes()[0]['readAt']]);
        $this->assertCount(0, collect(app(AppNotifications::class)->list($this->makeCustomer(), null, null, 50)['notifications'])->where('type', 'support_reply'), 'لا يظهر لغيره');
    }

    public function test_guest_reply_is_kept_for_email_and_state_can_be_undone(): void
    {
        $m = $this->message();
        $this->actingAs($this->admin)->post("/admin/messages/{$m->id}/reply", ['reply' => 'أهلاً وسهلاً'])->assertSessionHas('done', fn ($t) => str_contains($t, 'بالإيميل'));
        $this->assertStringContainsString(rawurlencode('أهلاً وسهلاً'), $this->get("/admin/messages?status=done&message={$m->id}")->viewData('current')['mail']);
        $this->post("/admin/messages/{$m->id}/mark", ['state' => 'new'])->assertSessionHas('done');
        $this->assertSame('new', $m->fresh()->status);
        $this->post("/admin/messages/{$m->id}/mark", ['state' => 'gone'])->assertSessionHasErrors('state');
    }

    public function test_new_message_refreshes_the_open_page(): void
    {
        $before = app(AdminBoard::class)->stamp();
        $this->message();
        $this->assertNotSame($before, app(AdminBoard::class)->stamp());
    }
}
