<?php

namespace Tests\Feature;

use App\Models\Address;
use Illuminate\Support\Facades\Hash;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * "حسابي": المعلومات الشخصية، كلمة المرور، والعناوين.
 */
class AccountTest extends TestCase
{
    use StoreFixtures;

    public function test_account_pages_require_login(): void
    {
        foreach (['/account', '/account/addresses', '/account/orders'] as $uri) {
            $this->get($uri)->assertRedirect(route('auth.access'));
        }
    }

    public function test_profile_page_shows_details_and_account_type(): void
    {
        $this->actingAs($this->makeCustomer(['first_name' => 'سامر', 'last_name' => 'الخطيب']))
            ->get('/account')->assertOk()->assertSee('سامر')->assertSee('زبون فردي');

        $this->actingAs($this->makeBusiness('pharmacist', 'pending'))
            ->get('/account')->assertOk()->assertSee('صيدلي')->assertSee('بانتظار اعتماد الإدارة');
    }

    public function test_profile_update_and_email_is_not_changeable(): void
    {
        $user = $this->makeCustomer();
        $email = $user->email;

        $this->actingAs($user)->put('/account/profile', [
            'first_name' => 'جديد', 'last_name' => 'اسم', 'phone' => '0933333333', 'email' => 'hack@x.com',
        ])->assertSessionHas('flash');

        $user->refresh();
        $this->assertSame('جديد', $user->first_name);
        $this->assertSame('0933333333', $user->phone);
        $this->assertSame($email, $user->email);
    }

    public function test_profile_rejects_invalid_phone(): void
    {
        $user = $this->makeCustomer(['phone' => '0911111111']);

        $this->actingAs($user)->put('/account/profile', ['first_name' => 'a', 'last_name' => 'b', 'phone' => '12345'])
            ->assertSessionHasErrors('phone');
        $this->assertSame('0911111111', $user->fresh()->phone);
    }

    public function test_password_change_requires_correct_current_password(): void
    {
        $user = $this->makeCustomer();

        $this->actingAs($user)->put('/account/password', [
            'current_password' => 'wrong-pass', 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123',
        ])->assertSessionHasErrorsIn('password', 'current_password');
        $this->assertTrue(Hash::check('secret-pass-1', $user->fresh()->password));

        $this->actingAs($user)->put('/account/password', [
            'current_password' => 'secret-pass-1', 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123',
        ])->assertSessionHas('flash');
        $this->assertTrue(Hash::check('new-pass-123', $user->fresh()->password));
    }

    // ───────── العناوين ─────────

    public function test_first_address_becomes_default_and_new_default_replaces_it(): void
    {
        $user = $this->makeCustomer();

        $this->actingAs($user)->post('/account/addresses', ['label' => 'المنزل', 'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'شارع الجلاء'])
            ->assertRedirect('/account/addresses');
        $home = Address::where('user_id', $user->id)->sole();
        $this->assertTrue($home->is_default);

        $this->actingAs($user)->post('/account/addresses', ['label' => 'العمل', 'city_code' => 'damascus', 'area' => 'البرامكة', 'street_address' => 'شارع بغداد', 'is_default' => '1']);
        $work = Address::where('user_id', $user->id)->where('label', 'العمل')->sole();

        $this->assertTrue($work->is_default);
        $this->assertFalse($home->fresh()->is_default);
        $this->assertSame(1, Address::where('user_id', $user->id)->where('is_default', true)->count());
    }

    public function test_address_validation(): void
    {
        $user = $this->makeCustomer();

        $this->actingAs($user)->post('/account/addresses', ['label' => '', 'city_code' => '', 'area' => '', 'street_address' => ''])
            ->assertSessionHasErrors(['label', 'city_code', 'area', 'street_address']);
        $this->assertSame(0, Address::where('user_id', $user->id)->count());
    }

    public function test_edit_and_make_default(): void
    {
        $user = $this->makeCustomer();
        $a = $user->addresses()->create(['label' => 'أ', 'city' => 'دمشق', 'street_address' => '1', 'is_default' => true]);
        $b = $user->addresses()->create(['label' => 'ب', 'city' => 'دمشق', 'street_address' => '2', 'is_default' => false]);

        $this->actingAs($user)->put("/account/addresses/{$b->id}", ['label' => 'المكتب', 'city_code' => 'aleppo', 'area' => 'الفرقان', 'street_address' => '3']);
        $this->assertSame('المكتب', $b->fresh()->label);
        $this->assertSame('حلب', $b->fresh()->city);

        $this->actingAs($user)->post("/account/addresses/{$b->id}/default");
        $this->assertTrue($b->fresh()->is_default);
        $this->assertFalse($a->fresh()->is_default);
    }

    public function test_delete_unused_address_and_default_moves(): void
    {
        $user = $this->makeCustomer();
        $a = $user->addresses()->create(['label' => 'أ', 'city' => 'دمشق', 'street_address' => '1', 'is_default' => true]);
        $b = $user->addresses()->create(['label' => 'ب', 'city' => 'دمشق', 'street_address' => '2', 'is_default' => false]);

        $this->actingAs($user)->delete("/account/addresses/{$a->id}")->assertSessionHas('flash');

        $this->assertNull(Address::find($a->id));
        $this->assertTrue($b->fresh()->is_default);
    }

    public function test_address_used_by_an_order_leaves_the_list_and_stays_on_the_order(): void
    {
        $order = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 1]);

        $street = $order->address->street_address;

        $this->actingAs($user)->delete("/account/addresses/{$order->address_id}")->assertSessionHas('flash');

        $this->assertSame(0, $user->addresses()->count());
        $this->assertSame($street, $order->fresh()->address->street_address);
    }

    public function test_cannot_touch_someone_elses_address(): void
    {
        $other = $this->makeCustomer()->addresses()->create(['label' => 'بيت', 'city' => 'حمص', 'street_address' => 'x', 'is_default' => true]);
        $me = $this->makeCustomer();

        $this->actingAs($me)->put("/account/addresses/{$other->id}", ['label' => 'hack', 'city_code' => 'damascus', 'area' => 'x', 'street_address' => 'y'])->assertNotFound();
        $this->actingAs($me)->post("/account/addresses/{$other->id}/default")->assertNotFound();
        $this->actingAs($me)->delete("/account/addresses/{$other->id}")->assertNotFound();

        $this->assertSame('بيت', $other->fresh()->label);
    }

    public function test_addresses_page_lists_addresses(): void
    {
        $user = $this->makeCustomer();
        $user->addresses()->create(['label' => 'المنزل', 'city' => 'دمشق', 'street_address' => 'المزة - فيلات غربية', 'is_default' => true]);

        $this->actingAs($user)->get('/account/addresses')->assertOk()->assertSee('المزة - فيلات غربية')->assertSee('الافتراضي');
    }
}
