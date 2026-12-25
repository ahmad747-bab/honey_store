<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\MobileApp\AppCourier;
use App\Services\MobileApp\AppId;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** ميزات التطبيق فوق الطلب والمنتجات: كلمة المرور، الحساب التجاري، الإشعارات، المندوب، المساعد، تواصل معنا */
class AppFeaturesTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        config(['store.auth_codes.show_dev_code' => true]);
        Http::fake(['*' => Http::response([], 500)]); // المساعد بدون نموذج: الردود المبنية على القواعد
    }

    private function as(User $user, string $password = 'secret-pass-1'): static
    {
        $token = $this->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => $password])->assertOk()->json('session.accessToken');
        $this->app['auth']->forgetGuards();

        return $this->withHeaders(['Authorization' => 'Bearer ' . $token]);
    }

    private function sample(string $schema, array $body): array
    {
        if ($dir = getenv('HONEYFLOW_SAMPLES')) {
            file_put_contents("{$dir}/{$schema}." . substr(md5(json_encode($body)), 0, 6) . '.json', json_encode($body, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION));
        }

        return $body;
    }

    private function order(User $user): int
    {
        $this->as($user)->postJson('/app/api/cart/items', ['productId' => AppId::encode($this->variant('HONEY-05-500')->id), 'quantity' => 1])->assertCreated();
        $address = $this->postJson('/app/api/addresses', ['cityCode' => 'damascus', 'area' => 'المزة', 'street' => 'شارع الجلاء', 'latitude' => 33.5, 'longitude' => 36.25, 'isDefault' => true])->assertCreated()->json('id');

        return AppId::decode($this->postJson('/app/api/orders', ['addressId' => $address, 'deliveryMethodCode' => 'store_delivery', 'paymentMethodCode' => 'cash_on_delivery', 'idempotencyKey' => uniqid()])->assertCreated()->json('id'));
    }

    public function test_forgotten_password_is_reset_with_a_code(): void
    {
        $user = $this->makeCustomer();
        $sent = $this->sample('VerificationResult', $this->postJson('/app/api/auth/password-reset/request', ['contact' => $user->email, 'channel' => 'email'])->assertStatus(202)->json());
        $code = $sent['verification']['developmentCode'];
        $this->assertMatchesRegularExpression('/^\d{4}$/', $code);

        $verify = ['contact' => $user->email, 'channel' => 'email', 'purpose' => 'password_reset'];
        $this->postJson('/app/api/auth/verification/verify', $verify + ['code' => $code === '0000' ? '1111' : '0000'])->assertStatus(400)->assertJsonPath('code', 'INVALID_VERIFICATION_CODE');
        $token = $this->postJson('/app/api/auth/verification/verify', $verify + ['code' => $code])->assertOk()->json('resetToken');

        $this->postJson('/app/api/auth/password-reset/complete', ['resetToken' => $token, 'password' => 'short'])->assertStatus(400)->assertJsonPath('code', 'INVALID_PASSWORD');
        $this->sample('SuccessResult', $this->postJson('/app/api/auth/password-reset/complete', ['resetToken' => $token, 'password' => 'brand-new-pass'])->assertOk()->json());
        $this->postJson('/app/api/auth/password-reset/complete', ['resetToken' => $token, 'password' => 'brand-new-pass'])->assertStatus(410)->assertJsonPath('code', 'RESET_TOKEN_EXPIRED');

        $this->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => 'secret-pass-1'])->assertStatus(401);
        $this->as($user, 'brand-new-pass')->postJson('/app/api/auth/password/change', ['currentPassword' => 'wrong-pass', 'newPassword' => 'another-pass-1'])->assertStatus(400);
        $this->postJson('/app/api/auth/password/change', ['currentPassword' => 'brand-new-pass', 'newPassword' => 'another-pass-1'])->assertOk();
    }

    public function test_unknown_contact_gets_the_same_answer_without_a_code(): void
    {
        $this->postJson('/app/api/auth/password-reset/request', ['contact' => 'nobody@example.test', 'channel' => 'email'])
            ->assertStatus(202)->assertJsonPath('verification', null);
    }

    public function test_profile_and_settings_are_saved(): void
    {
        $user = $this->makeCustomer();
        $settings = ['locale' => 'en', 'theme' => 'dark', 'automaticDirection' => true, 'layoutDirection' => 'ltr'];
        $data = $this->sample('AccountData', $this->as($user)->patchJson('/app/api/account', ['fullName' => 'ليلى الأحمد', 'phone' => '+963933445566', 'appPreferences' => $settings])->assertOk()->json());

        $this->assertSame(['ليلى الأحمد', '+963933445566', $settings], [$data['user']['fullName'], $data['user']['phone'], $data['appPreferences']]);
        $this->getJson('/app/api/account')->assertJsonPath('appPreferences.theme', 'dark');
        $this->assertSame('0933445566', $user->refresh()->phone);
        $this->patchJson('/app/api/account', ['phone' => '123'])->assertStatus(400)->assertJsonPath('code', 'INVALID_PHONE');
    }

    public function test_pharmacist_applies_with_a_license_and_gets_trade_prices_after_approval(): void
    {
        Storage::fake('local');
        $user = $this->makeCustomer();
        $this->as($user)->getJson('/app/api/account/professional-application')->assertOk()->assertJsonPath('nextStep', 'none');

        $application = ['accountType' => 'pharmacist', 'fullName' => 'سامر', 'email' => $user->email, 'phone' => '0911222333', 'businessName' => 'صيدلية الشفاء', 'city' => 'homs', 'detailedAddress' => 'شارع الحضارة'];
        $sent = $this->sample('ProfessionalApplicationResponse', $this->postJson('/app/api/account/professional-application', $application)->assertCreated()->json());
        $this->assertSame(['pharmacist_license_upload', 'pending', 'pharmacist'], [$sent['nextStep'], $sent['application']['approvalStatus'], $sent['user']['accountType']]);

        $this->sample('PharmacistLicenseStatusResponse', $this->getJson('/app/api/account/pharmacist-license')->assertOk()->assertJsonPath('document', null)->json());
        $this->post('/app/api/account/pharmacist-license', ['document' => UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload')], ['Accept' => 'application/json'])->assertStatus(400);
        $this->sample('PharmacistLicenseStatusResponse', $this->post('/app/api/account/pharmacist-license', ['document' => UploadedFile::fake()->create('license.pdf', 120, 'application/pdf')], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('document.originalFilename', 'license.pdf')->json());
        Storage::disk('local')->assertExists(BusinessProfile::where('user_id', $user->id)->value('license_document_url'));

        $this->artisan('store:business', ['email' => $user->email, 'action' => 'approve'])->assertSuccessful();
        $this->app['auth']->forgetGuards();
        $this->getJson('/app/api/auth/me')->assertJsonPath('user.professionalAccess', true);
        $this->getJson('/app/api/account/notifications?category=account')->assertJsonPath('notifications.0.type', 'business_approved');
        $this->postJson('/app/api/account/professional-application', $application)->assertStatus(409);
    }

    /** صيدلي سجّل من الموقع (بدون نموذج التطبيق) ورفع رخصته من التطبيق */
    public function test_pharmacist_from_the_website_can_upload_a_license_and_see_the_status(): void
    {
        Storage::fake('local');
        $user = $this->makeCustomer();
        BusinessProfile::create(['user_id' => $user->id, 'business_type' => 'pharmacist', 'business_name' => 'صيدلية النور', 'approval_status' => 'pending']);

        $this->as($user)->post('/app/api/account/pharmacist-license', ['document' => UploadedFile::fake()->create('license.pdf', 120, 'application/pdf')], ['Accept' => 'application/json'])->assertCreated();
        $this->sample('ProfessionalApplicationResponse', $this->getJson('/app/api/account/professional-application')->assertOk()
            ->assertJsonPath('nextStep', 'verification_status')->assertJsonPath('application.businessName', 'صيدلية النور')->assertJsonPath('application.email', $user->email)->json());
    }

    /** تاجر اعتمده المتجر من الموقع يشوف حالته بالتطبيق، بدون ما يرجع يقدّم طلب */
    public function test_business_approved_on_the_website_sees_its_status_in_the_app(): void
    {
        foreach (['merchant', 'pharmacist'] as $type) {
            $user = $this->makeCustomer();
            BusinessProfile::create(['user_id' => $user->id, 'business_type' => $type, 'business_name' => 'مركز الياسمين', 'approval_status' => 'approved', 'approved_at' => now()]);

            $this->app['auth']->forgetGuards();
            $this->sample('ProfessionalApplicationResponse', $this->as($user)->getJson('/app/api/account/professional-application')->assertOk()
                ->assertJsonPath('nextStep', 'verification_status')->assertJsonPath('application.approvalStatus', 'approved')
                ->assertJsonPath('application.accountType', $type)->assertJsonPath('application.phone', $user->phone === null ? null : '+963' . ltrim($user->phone, '0'))->json());
        }
    }

    public function test_merchant_can_register_from_the_app(): void
    {
        $email = 'app-merchant-' . uniqid() . '@example.test';
        $sent = $this->postJson('/app/api/auth/register', ['accountType' => 'merchant', 'fullName' => 'أبو علي', 'email' => $email, 'phone' => '0944556677', 'city' => 'homs', 'password' => 'secret-pass-1'])
            ->assertCreated()->assertJsonPath('user.accountType', 'merchant')->assertJsonPath('user.status', 'pending_approval')->json();
        $this->postJson('/app/api/auth/verification/verify', ['contact' => $email, 'channel' => 'email', 'purpose' => 'registration', 'code' => $sent['verification']['developmentCode']])
            ->assertOk()->assertJsonPath('user.accountType', 'merchant');
    }

    public function test_notifications_follow_the_order(): void
    {
        $user = $this->makeCustomer();
        $orderId = $this->order($user);
        app(OrderService::class)->setStatus($orderId, 'preparing');
        app(OrderService::class)->setStatus($orderId, 'out_for_delivery');

        $list = $this->sample('AccountNotifications', $this->getJson('/app/api/account/notifications?category=orders')->assertOk()->json());
        $this->assertSame(['order_preparing', 'order_pending'], array_slice(array_column($list['notifications'], 'type'), -2));
        $delivery = $this->getJson('/app/api/account/notifications?category=delivery')->json('notifications.0');
        $this->assertSame([AppId::encode($orderId), null], [$delivery['relatedEntityId'], $delivery['readAt']]);

        $unread = $this->getJson('/app/api/account/notifications')->json('unreadCount');
        $this->patchJson("/app/api/account/notifications/{$delivery['id']}")->assertNoContent();
        $this->getJson('/app/api/account/notifications')->assertJsonPath('unreadCount', $unread - 1);
        $this->deleteJson("/app/api/account/notifications/{$delivery['id']}")->assertNoContent();
        $this->getJson('/app/api/account/notifications?category=delivery')->assertJsonPath('totalCount', 0);
        $this->postJson('/app/api/account/notifications/read-all')->assertNoContent();
        $this->getJson('/app/api/account/notifications')->assertJsonPath('unreadCount', 0);
        $this->patchJson('/app/api/account/notifications/' . AppId::encode(987654321))->assertStatus(404);
    }

    public function test_reorder_reminder_after_a_month(): void
    {
        $user = $this->makeCustomer();
        $orderId = $this->order($user);
        app(OrderService::class)->setStatus($orderId, 'delivered');
        $this->assertSame('order_delivered', $this->getJson('/app/api/account/notifications?category=all')->assertOk()->json('notifications.0.type'));
        $types = fn () => array_column($this->getJson('/app/api/account/notifications?category=offers&limit=50')->json('notifications'), 'type');
        $this->assertNotContains('reorder_reminder', $types());
        $this->travel(31)->days();
        $this->assertContains('reorder_reminder', $types());
    }

    public function test_courier_delivers_with_live_location(): void
    {
        $user = $this->makeCustomer();
        $courier = $this->makeCustomer();
        $courier->forceFill(['role' => 'courier'])->save();
        $orderId = $this->order($user);
        $this->assertTrue(app(AppCourier::class)->assign($orderId, $courier));
        $order = '/app/api/orders/' . AppId::encode($orderId) . '/tracking';

        $this->app['auth']->forgetGuards();
        $task = $this->sample('DeliveryAgentAssignmentListResponse', $this->as($courier)->getJson('/app/api/delivery/assignments')->assertOk()->assertJsonCount(1, 'assignments')->json())['assignments'][0];
        $this->sample('DeliveryAgentOrderDetails', $this->getJson("/app/api/delivery/orders/{$task['orderId']}")->assertOk()->json());
        $url = "/app/api/delivery/assignments/{$task['id']}";
        $here = ['latitude' => 33.52, 'longitude' => 36.27, 'accuracy' => 12, 'recordedAt' => now()->toIso8601String()];

        $this->patchJson("{$url}/status", ['status' => 'delivered'])->assertStatus(409);
        $this->postJson("{$url}/tracking/start")->assertStatus(409);
        $this->sample('DeliveryAgentAssignmentItem', $this->patchJson("{$url}/status", ['status' => 'out_for_delivery'])->assertOk()->assertJsonPath('status', 'out_for_delivery')->json());
        $this->postJson("{$url}/location", $here)->assertStatus(409);
        $this->postJson("{$url}/tracking/start")->assertOk()->assertJsonPath('trackingActive', true);
        $this->sample('DeliveryLocationSnapshot', $this->postJson("{$url}/location", $here)->assertOk()->json());

        $this->app['auth']->forgetGuards();
        $seen = $this->sample('OrderTrackingSnapshot', $this->as($user)->getJson($order)->assertOk()->json());
        $this->assertSame([33.52, true, $courier->full_name], [$seen['latestLocation']['latitude'], $seen['etaAvailable'], $seen['assignment']['agentName']]);
        $this->assertGreaterThan(0, $seen['etaMinutes']);
        $this->getJson('/app/api/delivery/assignments')->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $this->as($courier)->patchJson("{$url}/status", ['status' => 'arrived'])->assertOk()->assertJsonPath('status', 'arrived');
        $this->app['auth']->forgetGuards();
        $this->as($user)->getJson('/app/api/account/notifications?category=delivery')->assertJsonPath('notifications.0.type', 'courier_arrived');
        $this->app['auth']->forgetGuards();
        $this->as($courier);
        $this->patchJson("{$url}/status", ['status' => 'delivered'])->assertOk()->assertJsonPath('trackingActive', false);
        $this->getJson('/app/api/delivery/assignments')->assertJsonCount(0, 'assignments');
        $this->sample('DeliveryHistoryResponse', $this->getJson('/app/api/delivery/history')->assertOk()->assertJsonPath('statistics.delivered', 1)->json());

        $this->app['auth']->forgetGuards();
        $this->as($user)->getJson($order)->assertJsonPath('latestLocation', null)->assertJsonPath('orderStatus', 'fulfilled');
    }

    public function test_contact_channels_and_message(): void
    {
        $this->sample('SupportContactChannelsResponse', $this->getJson('/app/api/support/contact-channels')->assertOk()->assertJsonPath('channels.whatsapp.enabled', true)->json());
        $body = ['fullName' => 'ليلى', 'email' => 'l@example.test', 'inquiryType' => 'general', 'subject' => 'سؤال', 'message' => 'بدي اسأل عن التوصيل', 'idempotencyKey' => uniqid()];
        $sent = $this->sample('SupportMessageSubmissionResult', $this->postJson('/app/api/support/messages', $body)->assertCreated()->json());
        $this->postJson('/app/api/support/messages', $body)->assertOk()->assertJsonPath('reference', $sent['reference'])->assertJsonPath('duplicate', true);
        $this->assertSame(1, SupportMessage::where('reference', $sent['reference'])->count());
    }

    public function test_recent_searches(): void
    {
        $this->as($this->makeCustomer());
        foreach (['سدر', 'زعتر', 'سدر'] as $query) {
            $this->postJson('/app/api/search/recent', ['query' => $query])->assertCreated();
        }
        $items = $this->sample('RecentSearchesResult', $this->getJson('/app/api/search/recent')->json())['items'];
        $this->assertSame(['سدر', 'زعتر'], array_column($items, 'query'));
        $this->deleteJson("/app/api/search/recent/{$items[0]['id']}")->assertNoContent();
        $this->getJson('/app/api/search/recent')->assertJsonCount(1, 'items');
        $this->deleteJson('/app/api/search/recent')->assertNoContent();
        $this->getJson('/app/api/search/recent')->assertJsonCount(0, 'items');
    }

    public function test_assistant_answers_with_app_cards_and_screens(): void
    {
        $guest = $this->postJson('/app/api/assistant/message', ['message' => 'وين طلبي؟'])->assertOk()->json();
        $this->assertContains('login', array_column($this->actions($guest), 'screen'));

        $user = $this->makeCustomer();
        $orderId = $this->order($user);
        $order = collect($this->postJson('/app/api/assistant/message', ['message' => 'وين طلبي؟'])->assertOk()->json('blocks'))->firstWhere('type', 'order');
        $this->assertSame([AppId::encode($orderId), '#' . $orderId], [$order['orderId'], $order['reference']]);

        $variant = $this->variant('HONEY-05-500');
        $cart = $this->postJson('/app/api/assistant/message', ['message' => 'شو في السلة؟', 'cart' => []])->json();
        $this->assertNotEmpty($cart['reply']);
        $products = collect($this->postJson('/app/api/assistant/message', ['message' => 'بدي ' . $variant->product->name_ar])->json('blocks'))->firstWhere('type', 'products');
        $this->assertGreaterThan(0, AppId::decode($products['items'][0]['productId']));
        $this->assertStringNotContainsString('http://localhost/account', json_encode($products));
    }

    private function actions(array $reply): array
    {
        return collect($reply['blocks'])->where('type', 'actions')->flatMap(fn ($b) => $b['items'])->all();
    }
}
