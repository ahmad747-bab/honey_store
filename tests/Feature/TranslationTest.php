<?php

namespace Tests\Feature;

use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * رسائل الخادم (الأخطاء، الدخول، الطلب) تتبع لغة الواجهة المحفوظة.
 */
class TranslationTest extends TestCase
{
    use StoreFixtures;

    public function test_login_errors_follow_language(): void
    {
        $this->post('/access/login', ['email' => 'nobody@test.local', 'password' => 'x'])
            ->assertSessionHasErrors(['email' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة.']);

        $this->getJson('/lang/en');
        $this->post('/access/login', ['email' => 'nobody@test.local', 'password' => 'x'])
            ->assertSessionHasErrors(['email' => 'Incorrect email or password.']);
    }

    public function test_registration_validation_in_english(): void
    {
        $this->getJson('/lang/en');

        $this->post('/access/register', ['account_category' => 'customer', 'phone' => '123'])
            ->assertSessionHasErrors([
                'first_name' => 'First name is required.',
                'phone'      => 'Phone number must be 10 digits and start with 09.',
                'password'   => 'Password is required.',
            ]);
    }

    public function test_order_errors_use_english_product_names(): void
    {
        $user = $this->makeCustomer();
        $this->getJson('/lang/en');
        $this->variant('HONEY-05-500')->update(['stock_quantity' => 10]);
        $errors = fn (int $quantity) => $this->actingAs($user)->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'Mezzeh', 'street_address' => 'x',
            'items' => [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => $quantity]],
        ])->assertStatus(422)->json('errors');

        $this->assertSame('The requested quantity of “Sidr Honey 500 g” is not available (in stock: 10).', $errors(12)['items'][0]);
        $this->assertStringStartsWith('You can order up to 30 pieces at a time.', $errors(500)['limit'][0]);

        $this->actingAs($user)->postJson('/orders', ['items' => [['product_variant_id' => 1, 'quantity' => 1]]])
            ->assertJsonValidationErrors(['city_code' => 'Governorate is required.']);
    }

    public function test_address_label_and_generic_rules_in_arabic(): void
    {
        $user = $this->makeCustomer();

        $this->actingAs($user)->post('/account/addresses', [
            'label' => str_repeat('أ', 60), 'city_code' => 'damascus', 'area' => 'x', 'street_address' => 'y',
        ])->assertSessionHasErrors(['label' => 'حقل اسم العنوان يجب ألا يزيد عن 50 حرفاً.']);
    }

    public function test_english_ui_strings_are_rendered_server_side(): void
    {
        $this->getJson('/lang/en');

        $this->get('/honey-types')->assertSee('Read more &amp; prices', false);
        $this->actingAs($this->makeCustomer())->get('/account/addresses')->assertSee('Delivery addresses');
    }
}
