<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\MobileApp\AppId;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** قيم لا ترسلها صفحاتنا: قائمة بدل النص، ونص مكسور. الجواب رسالة أو صفحة عادية، لا صفحة خطأ */
class StrangeInputTest extends TestCase
{
    use StoreFixtures;

    private const VALUES = ['قائمة' => ['x'], 'نص بداخله صفر' => "ab\0cd", 'نص مكسور' => "ab\xFFcd"];

    /** كل حقل وحده يأخذ قيمة غريبة وبقية الحقول صحيحة، ثم نفتح الصفحة التي بعدها (النموذج يعيد عرض ما كُتب فيه) */
    private function assertNothingBreaks(string $method, string $url, array $valid, ?User $user = null, ?string $guard = null): void
    {
        foreach (array_keys($valid) as $field) {
            foreach (self::VALUES as $name => $value) {
                $this->travel(2)->minutes();   // حتى لا نصل لحد المحاولات
                $this->app['auth']->forgetGuards();
                $client = $user ? $this->actingAs($user, $guard) : $this;
                $data = [$field => $value] + $valid;
                DB::beginTransaction();
                $answer = $method === 'GET' ? $client->get($url . '?' . http_build_query($data)) : $client->call($method, $url, $data);
                if ($next = $answer->headers->get('Location')) {
                    $this->assertLessThan(500, $answer->status());
                    $answer = $this->get($next);
                }
                $this->assertLessThan(500, $answer->status(), "{$method} {$url}، {$field} = {$name}: " . $answer->exception?->getMessage());
                DB::rollBack();
            }
        }
    }

    public function test_sign_in_pages(): void
    {
        $email = $this->makeCustomer()->email;
        $new = ['email' => 'strange@test.local', 'password' => 'password123'];
        $this->assertNothingBreaks('GET', '/access', ['return' => '/offers']);
        $this->assertNothingBreaks('POST', '/access/login', ['email' => $email, 'password' => 'password']);
        $this->assertNothingBreaks('POST', '/access/register', ['first_name' => 'ليلى', 'last_name' => 'حسن', 'phone' => '0931112223', 'account_category' => 'individual'] + $new + ['password_confirmation' => 'password123']);
        $this->assertNothingBreaks('POST', '/forgot-password', ['email' => $email]);
        $this->assertNothingBreaks('POST', '/app/api/auth/login', ['identifier' => $email, 'password' => 'password']);
        $this->assertNothingBreaks('POST', '/app/api/auth/register', ['accountType' => 'customer', 'fullName' => 'ليلى حسن', 'phone' => '0931112224', 'city' => 'damascus'] + $new);
        $this->assertNothingBreaks('POST', '/app/api/auth/quick-login', ['key' => 'abc']);
    }

    public function test_customer_pages(): void
    {
        $customer = $this->makeCustomer();
        $order = $this->placeOrder($customer, ['HONEY-05-500' => 1], ['payment_method' => 'sham_cash']);
        $this->assertNothingBreaks('PUT', "/account/addresses/{$order->address_id}", ['label' => 'المنزل', 'area' => 'المزة', 'street_address' => 'شارع', 'city_code' => 'damascus'], $customer);
        $this->assertNothingBreaks('PUT', '/account/profile', ['first_name' => 'سلمى', 'last_name' => 'حسن', 'phone' => '0931112226'], $customer);
        $this->assertNothingBreaks('POST', "/account/orders/{$order->id}/pay", ['number' => '123'], $customer);
        $this->assertNothingBreaks('GET', '/app/api/products', ['q' => 'عسل', 'category' => 'honey', 'weight' => '500', 'sortBy' => 'price_asc']);
        $this->assertNothingBreaks('GET', '/app/api/orders', ['status' => 'fulfilled', 'search' => '1', 'stage' => 'pending'], $customer, 'sanctum');
        $this->assertNothingBreaks('POST', '/app/api/orders/' . AppId::encode($order->id) . '/payment', ['reference' => '123'], $customer, 'sanctum');
    }

    public function test_dashboard_pages(): void
    {
        $admin = $this->makeAdmin();
        foreach (['orders', 'products', 'business'] as $page) {
            $this->assertNothingBreaks('GET', "/admin/{$page}", ['status' => 'all', 'q' => 'عسل'], $admin);
        }
        $this->assertNothingBreaks('GET', '/admin/offers', ['status' => 'all'], $admin);
        $this->assertNothingBreaks('POST', '/admin/couriers', ['name' => 'سامر علي', 'phone' => '0931112228'], $admin);
        $this->assertNothingBreaks('POST', '/admin/sham-cash', ['name' => 'متجر', 'number' => '123'], $admin);
    }

    public function test_error_details_are_shown_on_this_computer_only(): void
    {
        config(['app.debug' => true]);
        Route::middleware('web')->get('/break', fn () => throw new \RuntimeException('سر من الكود'));
        $this->get('/break')->assertStatus(500)->assertSee('سر من الكود');

        // زائر من الرابط (النفق يضيف ترويسته)، ثم جهاز آخر على نفس الشبكة
        foreach ([['HTTP_X_FORWARDED_FOR' => '5.6.7.8'], ['REMOTE_ADDR' => '192.168.1.20']] as $visitor) {
            config(['app.debug' => true]);
            $this->withServerVariables($visitor)->get('/break')->assertStatus(500)->assertDontSee('سر من الكود')->assertDontSee('RuntimeException');
            config(['app.debug' => true]);
            $this->withServerVariables($visitor)->getJson('/break')->assertStatus(500)->assertJsonMissingPath('trace')->assertDontSee('سر من الكود');
        }
    }
}
