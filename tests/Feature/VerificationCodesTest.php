<?php

namespace Tests\Feature;

use App\Services\AuthCodeService;
use App\Services\Store\Contracts\VerificationCodes;
use Illuminate\Support\Facades\Hash;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * رموز التحقق (6 أرقام): الخدمة نفسها، ونسيت كلمة المرور، وتأكيد البريد.
 */
class VerificationCodesTest extends TestCase
{
    use StoreFixtures;

    private VerificationCodes $codes;

    protected function setUp(): void
    {
        parent::setUp();
        // في الاختبارات نحتاج الرمز نفسه (بدل قراءته من الإيميل)
        config(['store.auth_codes.show_dev_code' => true]);
        $this->codes = app(VerificationCodes::class);
    }

    private function wrongCode(string $right): string
    {
        return $right === '000000' ? '111111' : '000000';
    }

    // ───────── الخدمة ─────────

    public function test_code_is_six_digits_single_use(): void
    {
        $code = $this->codes->issue('a@test.local', VerificationCodes::PURPOSE_VERIFY)['dev_code'];

        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $this->assertSame(VerificationCodes::INVALID, $this->codes->verify('a@test.local', VerificationCodes::PURPOSE_VERIFY, $this->wrongCode($code)));
        $this->assertSame(VerificationCodes::OK, $this->codes->verify('A@test.local ', VerificationCodes::PURPOSE_VERIFY, $code));
        $this->assertSame(VerificationCodes::EXPIRED, $this->codes->verify('a@test.local', VerificationCodes::PURPOSE_VERIFY, $code));
    }

    public function test_code_is_locked_after_five_wrong_attempts(): void
    {
        $code = $this->codes->issue('b@test.local', VerificationCodes::PURPOSE_RESET)['dev_code'];
        for ($i = 0; $i < 5; $i++) {
            $this->codes->verify('b@test.local', VerificationCodes::PURPOSE_RESET, $this->wrongCode($code));
        }

        $this->assertSame(VerificationCodes::TOO_MANY, $this->codes->verify('b@test.local', VerificationCodes::PURPOSE_RESET, $code));
    }

    public function test_codes_are_separate_per_purpose_and_resend_has_cooldown(): void
    {
        $code = $this->codes->issue('c@test.local', VerificationCodes::PURPOSE_VERIFY)['dev_code'];

        $this->assertSame(VerificationCodes::EXPIRED, $this->codes->verify('c@test.local', VerificationCodes::PURPOSE_RESET, $code));
        $this->assertGreaterThan(0, $this->codes->secondsUntilResend('c@test.local', VerificationCodes::PURPOSE_VERIFY));
    }

    public function test_dev_code_is_hidden_outside_local(): void
    {
        config(['store.auth_codes.show_dev_code' => false]);

        $this->assertNull($this->codes->issue('d@test.local', VerificationCodes::PURPOSE_VERIFY)['dev_code']);
    }

    public function test_email_masking(): void
    {
        $this->assertSame('ha••••@gmail.com', AuthCodeService::maskEmail('hamzah@gmail.com'));
        $this->assertSame('br••••••@verify.test', AuthCodeService::maskEmail('browser-test@verify.test'));
    }

    // ───────── نسيت كلمة المرور ─────────

    public function test_forgot_password_does_not_reveal_whether_email_exists(): void
    {
        $this->post('/forgot-password', ['email' => 'nobody@test.local'])->assertRedirect('/reset-password');
        $this->assertFalse($this->codes->hasActiveCode('nobody@test.local', VerificationCodes::PURPOSE_RESET));

        $this->makeCustomer(['email' => 'known@test.local']);
        $this->post('/forgot-password', ['email' => 'KNOWN@test.local'])->assertRedirect('/reset-password');
        $this->assertTrue($this->codes->hasActiveCode('known@test.local', VerificationCodes::PURPOSE_RESET));
    }

    public function test_reset_page_shows_test_mode_code(): void
    {
        $this->makeCustomer(['email' => 'show@test.local']);

        $this->followingRedirects()->post('/forgot-password', ['email' => 'show@test.local'])
            ->assertOk()->assertSee('dev-code', false)->assertSee('sh•••@test.local');
    }

    public function test_reset_code_is_shown_only_on_the_store_computer(): void
    {
        $this->makeCustomer(['email' => 'victim@test.local']);
        $ask = fn () => $this->post('/forgot-password', ['email' => 'victim@test.local']);

        // من النفق (ngrok يضيف الترويسة لكل زائر) ومن جهاز آخر على نفس الشبكة: لا رمز، ولا كلام عن رسالة لن تصل
        $this->withHeader('X-Forwarded-For', '5.133.20.9');
        $ask()->assertSessionHasErrors('email')->assertSessionMissing('dev_code');
        $this->get('/forgot-password')->assertOk()->assertSee('wa.me')->assertDontSee('name="email"', false);
        $this->flushHeaders()->withServerVariables(['REMOTE_ADDR' => '192.168.1.20']);
        $ask()->assertSessionHasErrors('email')->assertSessionMissing('dev_code');
        $this->assertFalse($this->codes->hasActiveCode('victim@test.local', VerificationCodes::PURPOSE_RESET));

        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1']);
        $this->get('/forgot-password')->assertOk()->assertSee('name="email"', false);
        $ask()->assertRedirect('/reset-password')->assertSessionHas('dev_code');
    }

    public function test_the_store_gives_the_code_from_its_computer_and_the_customer_uses_it_from_outside(): void
    {
        $user = $this->makeCustomer(['email' => 'forgot@test.local']);
        $this->post('/forgot-password', ['email' => 'forgot@test.local']);
        $code = session('dev_code');

        $this->withHeader('X-Forwarded-For', '5.133.20.9')
            ->post('/reset-password', ['email' => 'forgot@test.local', 'code' => $code, 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'])
            ->assertRedirect(route('auth.access'));
        $this->assertTrue(Hash::check('new-pass-123', $user->fresh()->password));
    }

    public function test_admin_password_is_reset_from_the_store_computer_only(): void
    {
        $admin = $this->makeCustomer(['email' => 'boss@test.local', 'role' => 'admin']);
        $form = ['email' => 'boss@test.local', 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'];

        // حتى مع إيميل حقيقي، وحتى لو عرف أحد الرمز
        config(['mail.default' => 'smtp', 'store.auth_codes.show_dev_code' => false]);
        $this->withHeader('X-Forwarded-For', '5.133.20.9')->post('/forgot-password', ['email' => 'boss@test.local'])->assertRedirect('/reset-password');
        $this->assertFalse($this->codes->hasActiveCode('boss@test.local', VerificationCodes::PURPOSE_RESET));

        // الرمز من شاشة كمبيوتر المتجر
        config(['mail.default' => 'array', 'store.auth_codes.show_dev_code' => true]);
        $code = function () {
            $this->travel(61)->seconds();
            $this->flushHeaders()->post('/forgot-password', ['email' => 'boss@test.local'])->assertRedirect('/reset-password');

            return session('dev_code');
        };
        $known = $code();
        $this->withHeader('X-Forwarded-For', '5.133.20.9')->post('/reset-password', $form + ['code' => $known])->assertSessionHasErrors('code');
        $this->assertTrue(Hash::check('secret-pass-1', $admin->fresh()->password));

        $known = $code();
        $this->post('/reset-password', $form + ['code' => $known])->assertRedirect(route('auth.access'));
        $this->assertTrue(Hash::check('new-pass-123', $admin->fresh()->password));
    }

    public function test_password_reset_with_code(): void
    {
        $user = $this->makeCustomer(['email' => 'reset@test.local']);
        $oldToken = $user->remember_token;
        $code = $this->codes->issue('reset@test.local', VerificationCodes::PURPOSE_RESET)['dev_code'];

        $this->post('/reset-password', ['email' => 'reset@test.local', 'code' => $this->wrongCode($code), 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'])
            ->assertSessionHasErrors('code');
        $this->assertTrue(Hash::check('secret-pass-1', $user->fresh()->password));

        $this->post('/reset-password', ['email' => 'reset@test.local', 'code' => $code, 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'])
            ->assertRedirect(route('auth.access'))->assertSessionHas('status');

        $user->refresh();
        $this->assertTrue(Hash::check('new-pass-123', $user->password));
        $this->assertNotSame($oldToken, $user->remember_token);

        // الرمز لا يُستعمل مرتين
        $this->post('/reset-password', ['email' => 'reset@test.local', 'code' => $code, 'password' => 'another-pass-1', 'password_confirmation' => 'another-pass-1'])
            ->assertSessionHasErrors('code');
    }

    public function test_forgot_password_is_for_guests_only(): void
    {
        $this->actingAs($this->makeCustomer())->get('/forgot-password')->assertRedirect('/');
    }

    // ───────── تأكيد البريد (عند تفعيل الميزة) ─────────

    public function test_email_verification_flow_when_enabled(): void
    {
        config(['store.auth_codes.enabled' => true]);
        $user = $this->makeCustomer(['email' => 'verify@test.local', 'email_verified_at' => null]);
        $item = [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]];

        // لا طلبات قبل التأكيد
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => $item])
            ->assertForbidden()->assertJsonPath('verify_url', route('verification.notice'));

        // زيارة الصفحة تُصدر رمزاً وتعرض البريد مخفياً
        $this->actingAs($user)->get('/verify-email')->assertOk()->assertSee('ve••••@test.local');
        $this->assertTrue($this->codes->hasActiveCode('verify@test.local', VerificationCodes::PURPOSE_VERIFY));

        $code = $this->codes->issue('verify@test.local', VerificationCodes::PURPOSE_VERIFY)['dev_code'];
        $this->actingAs($user)->post('/verify-email', ['code' => $this->wrongCode($code)])->assertSessionHasErrors('code');
        $this->assertNull($user->fresh()->email_verified_at);

        $this->actingAs($user)->post('/verify-email', ['code' => $code])->assertSessionHas('flash');
        $this->assertNotNull($user->fresh()->email_verified_at);

        $this->actingAs($user->fresh())->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => $item])->assertCreated();
        $this->actingAs($user->fresh())->get('/verify-email')->assertRedirect('/');
    }

    public function test_registration_and_login_go_to_verification_when_enabled(): void
    {
        config(['store.auth_codes.enabled' => true]);

        $this->post('/access/register', [
            'first_name' => 'جديد', 'last_name' => 'تجربة', 'email' => 'fresh@test.local', 'phone' => '0955555555',
            'account_category' => 'customer', 'password' => 'secret-pass-1', 'password_confirmation' => 'secret-pass-1',
        ])->assertRedirect(route('verification.notice'));

        $this->post('/access/logout');
        $this->post('/access/login', ['email' => 'fresh@test.local', 'password' => 'secret-pass-1'])
            ->assertRedirect(route('verification.notice'));
    }

    public function test_features_stay_hidden_when_disabled(): void
    {
        config(['store.auth_codes.enabled' => false]);

        $this->get('/access')->assertDontSee('نسيت كلمة المرور؟');

        $user = $this->makeCustomer(['email_verified_at' => null]);
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'y', 'items' => [
            ['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1],
        ]])->assertCreated();
    }
}
