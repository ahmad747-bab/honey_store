<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\User;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * الدخول وإنشاء الحساب والخروج.
 */
class AuthTest extends TestCase
{
    use StoreFixtures;

    private function registration(array $overrides = []): array
    {
        return array_merge([
            'first_name'            => 'أحمد',
            'last_name'             => 'الحسن',
            'email'                 => 'new-user@test.local',
            'phone'                 => '0944444444',
            'account_category'      => 'customer',
            'password'              => 'secret-pass-1',
            'password_confirmation' => 'secret-pass-1',
        ], $overrides);
    }

    public function test_customer_registration_logs_in(): void
    {
        $this->post('/access/register', $this->registration())->assertRedirect('/');

        $user = User::where('email', 'new-user@test.local')->sole();
        $this->assertAuthenticatedAs($user);
        $this->assertSame('retail_customer', $user->role);
        $this->assertNull($user->businessProfile);
    }

    public function test_business_registration_is_pending_approval(): void
    {
        $this->post('/access/register', $this->registration([
            'account_category' => 'business', 'business_role' => 'pharmacist', 'business_name' => 'صيدلية الشفاء',
            'syndicate_id' => ' PH-2026-4410 ', 'commercial_register' => 'CR-98765',   // حقل مخفي بقي فيه رقم من اختيار سابق
        ]))->assertRedirect('/');

        $user = User::where('email', 'new-user@test.local')->sole();
        $this->assertSame('business_customer', $user->role);
        $this->assertSame(CustomerTier::where('slug', 'pharmacist')->value('id'), $user->tier_id);
        $profile = BusinessProfile::where('user_id', $user->id)->sole();
        $this->assertSame(['pending', 'PH-2026-4410', null], [$profile->approval_status, $profile->reference_number, $profile->activity]);
    }

    public function test_business_registration_needs_its_official_number(): void
    {
        $business = fn (array $data) => $this->registration(['account_category' => 'business', 'business_name' => 'نشاط'] + $data);

        $this->post('/access/register', $business(['business_role' => 'pharmacist']))->assertSessionHasErrors('syndicate_id')->assertSessionDoesntHaveErrors('commercial_register');
        $this->post('/access/register', $business(['business_role' => 'merchant', 'commercial_register' => '1']))->assertSessionHasErrors('commercial_register');
        $this->post('/access/register', $business(['business_role' => 'other_business']))->assertSessionHasErrors('other_activity');
        $this->assertSame(0, User::count());

        $this->post('/access/register', $business(['business_role' => 'other_business', 'other_activity' => 'عطار', 'other_reference_code' => 'A-7']))->assertRedirect('/');
        $this->assertSame(['A-7', 'عطار'], array_values(BusinessProfile::sole()->only(['reference_number', 'activity'])));
    }

    /** زبون عادي: النموذج يرسل business_role الافتراضي (تاجر) مع الحقول المخفية فارغة */
    public function test_customer_is_not_asked_for_business_numbers(): void
    {
        $this->post('/access/register', $this->registration(['business_role' => 'merchant', 'commercial_register' => '', 'syndicate_id' => '', 'business_name' => '']))->assertRedirect('/');
        $this->assertSame(0, BusinessProfile::count());
    }

    public function test_registration_validation_and_duplicate_email(): void
    {
        $this->makeCustomer(['email' => 'taken@test.local']);

        $this->post('/access/register', $this->registration(['email' => 'TAKEN@test.local']))->assertSessionHasErrors('email');
        $this->post('/access/register', $this->registration(['phone' => '123']))->assertSessionHasErrors('phone');
        $this->post('/access/register', $this->registration(['password_confirmation' => 'different']))->assertSessionHasErrors('password');
        $this->post('/access/register', $this->registration(['account_category' => 'business']))->assertSessionHasErrors(['business_role', 'business_name']);

        $this->assertGuest();
        $this->assertSame(1, User::count());
    }

    public function test_login_success_wrong_password_and_inactive_account(): void
    {
        $user = $this->makeCustomer(['email' => 'login@test.local']);

        $this->post('/access/login', ['email' => 'login@test.local', 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->post('/access/login', ['email' => 'login@test.local', 'password' => 'secret-pass-1'])->assertRedirect('/');
        $this->assertAuthenticatedAs($user);

        $this->post('/access/logout')->assertRedirect(route('auth.access'));
        $this->assertGuest();

        $user->update(['is_active' => false]);
        $this->post('/access/login', ['email' => 'login@test.local', 'password' => 'secret-pass-1'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_login_returns_to_the_page_the_user_came_from(): void
    {
        $this->makeCustomer(['email' => 'back@test.local']);

        $this->get('/access?return=/honey-types')->assertOk();
        $this->post('/access/login', ['email' => 'back@test.local', 'password' => 'secret-pass-1'])->assertRedirect('/honey-types');
    }

    public function test_return_parameter_cannot_redirect_to_another_site(): void
    {
        $this->makeCustomer(['email' => 'safe@test.local']);

        $this->get('/access?return=//evil.example.com')->assertOk();
        $this->post('/access/login', ['email' => 'safe@test.local', 'password' => 'secret-pass-1'])->assertRedirect('/');
    }

    public function test_logged_in_user_cannot_open_login_page(): void
    {
        $this->actingAs($this->makeCustomer())->get('/access')->assertRedirect('/');
    }
}
