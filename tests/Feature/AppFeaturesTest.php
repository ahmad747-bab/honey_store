<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\Admin\AdminBusiness;
use App\Services\Admin\AdminNews;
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
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);

        $verify = ['contact' => $user->email, 'channel' => 'email', 'purpose' => 'password_reset'];
        $this->postJson('/app/api/auth/verification/verify', $verify + ['code' => $code === '000000' ? '111111' : '000000'])->assertStatus(400)->assertJsonPath('code', 'INVALID_VERIFICATION_CODE');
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
        $ask = fn (string $contact) => $this->postJson('/app/api/auth/password-reset/request', ['contact' => $contact, 'channel' => 'email']);
        $ask('nobody@example.test')->assertStatus(202)->assertJsonPath('verification', null);

        // إيميل حقيقي شغّال: الجواب نفسه حرفياً لمن عنده حساب ولمن ليس عنده، والانتظار نفسه
        config(['mail.default' => 'smtp', 'store.auth_codes.show_dev_code' => false]);
        \Illuminate\Support\Facades\Mail::shouldReceive('raw')->once();
        $user = $this->makeCustomer();
        $this->assertSame($ask('other@example.test')->assertStatus(202)->json(), $ask($user->email)->assertStatus(202)->json());
        foreach (['other@example.test', $user->email] as $contact) {
            $ask($contact)->assertStatus(429)->assertJsonPath('code', 'RATE_LIMITED');
        }
        $this->travel(61)->seconds();
        \Illuminate\Support\Facades\Mail::shouldReceive('raw')->once();
        $ask($user->email)->assertStatus(202);
    }

    public function test_reset_code_is_never_shown_to_the_app_from_outside(): void
    {
        $user = $this->makeCustomer();
        $ask = ['contact' => $user->email, 'channel' => 'email'];
        $outside = ['X-Forwarded-For' => '5.133.20.9'];

        // من النفق: لا رمز ولا وعد برسالة لن تصل، والجواب واحد للحساب الموجود وغير الموجود
        foreach ([$user->email, 'nobody@example.test'] as $contact) {
            $this->postJson('/app/api/auth/password-reset/request', ['contact' => $contact] + $ask, $outside)->assertStatus(503)
                ->assertJsonPath('code', 'EMAIL_SENDER_NOT_CONFIGURED')->assertJsonMissingPath('verification');
        }
        $this->postJson('/app/api/auth/verification/resend', $ask + ['purpose' => 'password_reset'], $outside)->assertStatus(503)->assertJsonMissingPath('verification');

        // موقع غريب مفتوح بمتصفح كمبيوتر المتجر يطلبه من خلف ظهر صاحبه (والمتصفح يكتب اسمه، أو null إذا أخفاه)
        foreach (['https://evil.example', 'https://localhost.evil.example', 'null'] as $origin) {
            $this->flushHeaders()->postJson('/app/api/auth/password-reset/request', $ask, ['Origin' => $origin])->assertStatus(503)->assertJsonMissingPath('verification');
        }

        // ومن كمبيوتر المتجر يظهر للتجربة
        $this->flushHeaders()->postJson('/app/api/auth/password-reset/request', $ask, ['Origin' => 'http://localhost:8081'])->assertStatus(202)->assertJsonPath('verification.deliveryMode', 'development');
    }

    public function test_password_change_signs_out_the_other_phones_only(): void
    {
        $user = $this->makeCustomer();
        $login = fn () => $this->flushHeaders()->postJson('/app/api/auth/login', ['identifier' => $user->email, 'password' => 'secret-pass-1'])->assertOk()->json('session.accessToken');
        $me = function (string $token) {
            $this->app['auth']->forgetGuards();

            return $this->withToken($token)->getJson('/app/api/auth/me')->status();
        };
        [$mine, $other] = [$login(), $login()];
        $this->app['auth']->forgetGuards();
        $finger = $this->withToken($other)->postJson('/app/api/auth/quick-login/enable')->assertCreated()->json('key');
        \App\Models\AppDevice::create(['user_id' => $user->id, 'channel' => 'expo', 'address' => 'ExponentPushToken[x]', 'address_hash' => hash('sha256', 'x'), 'locale' => 'ar']);

        $this->app['auth']->forgetGuards();
        $this->withToken($mine)->postJson('/app/api/auth/password/change', ['currentPassword' => 'secret-pass-1', 'newPassword' => 'another-pass-1'])->assertOk();

        $this->assertSame([200, 401], [$me($mine), $me($other)]);
        $this->flushHeaders()->postJson('/app/api/auth/quick-login', ['key' => $finger])->assertStatus(401)->assertJsonPath('code', 'QUICK_LOGIN_EXPIRED');
        $this->assertDatabaseMissing('app_devices', ['user_id' => $user->id]);
    }

    public function test_reset_signs_out_every_phone_and_old_sessions_expire(): void
    {
        $user = $this->makeCustomer();
        $token = $user->createToken('honeyflow-app')->plainTextToken;
        $this->withToken($token)->getJson('/app/api/auth/me')->assertOk();

        app(\App\Services\Store\Contracts\AuthService::class)->resetPassword($user->email, 'brand-new-pass');
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/app/api/auth/me')->assertStatus(401);

        $fresh = $user->fresh()->createToken('honeyflow-app')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($fresh)->getJson('/app/api/auth/me')->assertOk();
        $this->travel(91)->days();
        $this->app['auth']->forgetGuards();
        $this->withToken($fresh)->getJson('/app/api/auth/me')->assertStatus(401);
    }

    public function test_profile_and_settings_are_saved(): void
    {
        $user = $this->makeCustomer();
        $settings = ['locale' => 'en', 'theme' => 'dark', 'automaticDirection' => true, 'layoutDirection' => 'ltr'];
        $data = $this->sample('AccountData', $this->as($user)->patchJson('/app/api/account', ['fullName' => 'ليلى الأحمد', 'phone' => '+963933445566', 'currentPassword' => 'secret-pass-1', 'appPreferences' => $settings])->assertOk()->json());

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

        $application = ['accountType' => 'pharmacist', 'fullName' => 'سامر', 'email' => $user->email, 'phone' => '0911222333', 'businessName' => 'صيدلية الشفاء', 'referenceNumber' => 'N-4471', 'city' => 'homs', 'detailedAddress' => 'شارع الحضارة'];
        $photo = fn () => UploadedFile::fake()->image('license.jpg');
        // بلا رقم أو بلا صورة: الطلب ما بيمشي، ولا يصل للأدمن شي ناقص
        $this->postJson('/app/api/account/professional-application', array_diff_key($application, ['referenceNumber' => 1]))->assertStatus(422);
        $this->postJson('/app/api/account/professional-application', $application)->assertStatus(400)->assertJsonPath('code', 'DOCUMENT_REQUIRED');
        $this->assertDatabaseMissing('business_profiles', ['user_id' => $user->id]);

        $sent = $this->sample('ProfessionalApplicationResponse', $this->post('/app/api/account/professional-application', $application + ['document' => $photo()], ['Accept' => 'application/json'])->assertCreated()->json());
        $this->assertSame(['verification_status', 'pending', 'pharmacist', 'N-4471', true, false], [$sent['nextStep'], $sent['application']['approvalStatus'], $sent['user']['accountType'],
            $sent['application']['referenceNumber'], $sent['application']['hasDocument'], $sent['application']['needsReply']]);
        $this->assertDatabaseHas('business_profiles', ['user_id' => $user->id, 'reference_number' => 'N-4471', 'approval_status' => 'pending']);

        $this->sample('PharmacistLicenseStatusResponse', $this->getJson('/app/api/account/pharmacist-license')->assertOk()->assertJsonPath('document.originalFilename', 'license.jpg')->json());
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
        $this->postJson('/app/api/auth/register', ['accountType' => 'merchant', 'fullName' => 'أبو علي', 'email' => $email, 'phone' => '0944556677', 'city' => 'homs', 'password' => 'secret-pass-1'])
            ->assertCreated()->assertJsonPath('user.accountType', 'merchant')->assertJsonPath('user.status', 'pending_approval')->assertJsonPath('user.city', 'حمص');

        // الحساب انعمل بس البيانات لسا: التطبيق يفتح النموذج، والأدمن ما بيوصله شي
        $user = User::firstWhere('email', $email);
        $admin = $this->makeAdmin();
        $keys = fn () => array_column(app(AdminNews::class)->list($admin), 'key');
        $profile = $user->businessProfile;
        $before = app(AdminBusiness::class)->counts()['pending'];
        $this->as($user)->getJson('/app/api/account/professional-application')->assertJsonPath('application', null)->assertJsonPath('nextStep', 'none');
        $this->assertNotContains("business-{$profile->id}", $keys());
        $this->assertNull(app(AdminBusiness::class)->find($profile->id));

        Storage::fake('local');
        $application = ['accountType' => 'merchant', 'fullName' => 'أبو علي', 'email' => $email, 'phone' => '0944556677', 'businessName' => 'متجر الشام', 'referenceNumber' => 'SJ-90210', 'city' => 'homs', 'detailedAddress' => 'شارع الدبلان'];
        $this->post('/app/api/account/professional-application', $application + ['document' => UploadedFile::fake()->image('register.png')], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('application.referenceNumber', 'SJ-90210')->assertJsonPath('application.hasDocument', true);
        $this->assertSame($before + 1, app(AdminBusiness::class)->counts()['pending']);
        $this->assertContains("business-{$profile->id}", $keys());
        $file = app(AdminBusiness::class)->find($profile->id);
        $this->assertSame(['متجر الشام', 'SJ-90210', true, 'حمص، شارع الدبلان'], [$file['business'], $file['number'], $file['license'] !== null, $file['address']]);

        // الأدمن طلب معلومة: بتوصله، وبيعدّل ويبعت من التطبيق، والرد يرجع للأدمن
        app(AdminBusiness::class)->decide($profile->id, 'ask', $file['seen'], 'الصورة مو واضحة', $admin);
        $this->app['auth']->forgetGuards();
        $this->as($user)->getJson('/app/api/account/professional-application')->assertJsonPath('application.needsReply', true)->assertJsonPath('application.reviewNotes', 'الصورة مو واضحة');
        $this->postJson('/app/api/account/professional-application', ['additionalInfo' => 'بعتت صورة أوضح'] + $application)->assertCreated()->assertJsonPath('application.needsReply', false);
        $this->assertSame(['info', 'reply'], array_column($profile->refresh()->reviews, 'decision'));
    }

    /** سجّل كتاجر من التطبيق وما كمّل، وبعدها فتح الموقع: بيكمّل من هناك */
    public function test_unfinished_business_can_be_completed_on_the_website(): void
    {
        $user = $this->makeCustomer();
        $profile = BusinessProfile::create(['user_id' => $user->id, 'business_type' => 'merchant', 'business_name' => '', 'approval_status' => 'pending']);
        $this->actingAs($user)->get('/account')->assertOk()->assertSee('name="business_name"', false)->assertSee('لسا ما انبعت');
        $this->post('/account/business', ['reference_number' => 'SJ-1'])->assertSessionHasErrors('business_name', null, 'business');
        $this->post('/account/business', ['reference_number' => 'SJ-1', 'business_name' => 'متجر النور'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(['متجر النور', 'SJ-1'], [$profile->refresh()->business_name, $profile->reference_number]);
        $this->get('/account')->assertDontSee('name="business_name"', false);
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

    public function test_courier_sees_the_money_the_note_and_the_right_person(): void
    {
        $user = $this->makeCustomer();
        $orderId = $this->order($user);
        $address = $this->getJson('/app/api/addresses')->json('addresses.0');
        $this->patchJson("/app/api/addresses/{$address['id']}", ['recipientName' => 'أم زبون', 'phone' => '+963955111222', 'buildingApartment' => 'بناء 9 طابق 2'])
            ->assertOk()->assertJsonPath('recipientName', 'أم زبون')->assertJsonPath('phone', '+963955111222')->assertJsonPath('details', 'بناء 9 طابق 2');
        Delivery::where('order_id', $orderId)->update(['delivery_notes' => 'اتصل قبل ما توصل']);
        $courier = $this->makeCustomer(['role' => 'courier']);
        app(AppCourier::class)->assign($orderId, $courier);
        $total = AppId::money((float) Order::find($orderId)->total_price);

        $this->app['auth']->forgetGuards();
        $this->sample('DeliveryAgentOrderDetails', $this->as($courier)->getJson('/app/api/delivery/orders/' . AppId::encode($orderId))->assertOk()
            ->assertJsonPath('recipientName', 'أم زبون')->assertJsonPath('recipientPhone', '0955111222')->assertJsonPath('addressDetails', 'بناء 9 طابق 2')
            ->assertJsonPath('deliveryInstructions', 'اتصل قبل ما توصل')->assertJsonPath('dueSyp', $total)->assertJsonPath('isPaid', false)->json());
        $list = $this->sample('DeliveryAgentAssignmentListResponse', $this->getJson('/app/api/delivery/assignments')->assertOk()->assertJsonPath('cashSyp', '0.00')->assertJsonPath('deliveredToday', 0)->json());
        foreach (['out_for_delivery', 'delivered'] as $status) {
            $this->patchJson("/app/api/delivery/assignments/{$list['assignments'][0]['id']}/status", ['status' => $status])->assertOk();
        }
        $this->getJson('/app/api/delivery/assignments')->assertJsonPath('cashSyp', $total)->assertJsonPath('deliveredToday', 1);
        $this->get("/courier/{$courier->refresh()->courier_token}")->assertOk();
    }

    public function test_address_with_orders_can_be_removed_and_the_order_keeps_it(): void
    {
        $user = $this->makeCustomer();
        $orderId = $this->order($user);
        $address = $this->getJson('/app/api/addresses')->json('addresses.0');
        $this->deleteJson("/app/api/addresses/{$address['id']}")->assertNoContent();
        $this->getJson('/app/api/addresses')->assertJsonPath('addresses', []);
        $this->getJson('/app/api/orders/' . AppId::encode($orderId))->assertOk()->assertJsonPath('address.area', $address['area']);
    }

    public function test_profile_saves_the_city_and_asks_for_the_password_before_a_new_phone(): void
    {
        $user = $this->makeCustomer();
        $this->as($user)->patchJson('/app/api/account', ['city' => 'homs'])->assertOk()->assertJsonPath('user.city', 'حمص');
        $this->patchJson('/app/api/account', ['phone' => '0911000111', 'currentPassword' => 'wrong'])->assertStatus(400)->assertJsonPath('code', 'INVALID_CURRENT_PASSWORD');
        $this->patchJson('/app/api/account', ['phone' => '0911000111', 'currentPassword' => 'secret-pass-1'])->assertOk()->assertJsonPath('user.phone', '+963911000111');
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
