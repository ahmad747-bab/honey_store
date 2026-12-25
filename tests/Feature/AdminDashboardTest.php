<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\ProductVariant;
use App\Models\SupportMessage;
use App\Services\Admin\AdminBoard;
use App\Support\Arabic;
use Illuminate\Support\Carbon;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: من يدخلها، وأرقام الصفحة الرئيسية */
class AdminDashboardTest extends TestCase
{
    use StoreFixtures;

    public function test_only_the_admin_gets_in(): void
    {
        $this->get('/admin')->assertRedirect(route('auth.access'));
        $this->actingAs($this->makeCustomer())->get('/admin')->assertForbidden();
        $this->actingAs($this->makeBusiness())->get('/admin')->assertForbidden();
        $this->actingAs($this->makeCustomer(['role' => 'courier']))->get('/admin')->assertForbidden();
        $this->actingAs($this->makeAdmin())->get('/admin')->assertOk()->assertSee('مبيعات اليوم')->assertSee('مكتبك فاضي');
    }

    public function test_admin_login_opens_the_dashboard_unless_another_page_was_asked_for(): void
    {
        $login = ['email' => $this->makeAdmin()->email, 'password' => 'secret-pass-1'];

        $this->post('/access/login', $login)->assertRedirect(route('admin.home'));
        $this->post('/access/logout');
        $this->get('/access?return=/');
        $this->post('/access/login', $login)->assertRedirect(route('admin.home'));
        $this->post('/access/logout');
        $this->get('/access?return=/honey-types');
        $this->post('/access/login', $login)->assertRedirect('/honey-types');
    }

    public function test_dashboard_link_is_shown_to_the_admin_only(): void
    {
        $this->actingAs($this->makeAdmin())->get('/')->assertSee(route('admin.home'), false);
        $this->actingAs($this->makeCustomer())->get('/')->assertDontSee(route('admin.home'), false);
    }

    public function test_dashboard_stays_arabic_when_the_site_is_english(): void
    {
        $this->getJson('/lang/en');
        $this->actingAs($this->makeAdmin())->get('/admin')->assertSee('رحلة الطلبات')->assertSee('dir="rtl"', false);
    }

    public function test_home_numbers(): void
    {
        // 23:30 UTC = بعد نصف الليل بدمشق، فهو يوم جديد هناك
        Carbon::setTestNow('2026-12-24 23:30:00');
        $customer = $this->makeCustomer();
        $order = fn (string $at, string $status, int $qty = 1) => tap($this->placeOrder($customer, ['HONEY-05-1000' => $qty]))->forceFill(['created_at' => $at, 'order_status' => $status])->save();
        $order('2026-12-24 22:00:00', 'pending', 2);          // اليوم (01:00 بدمشق)
        $done = $order('2026-12-24 21:30:00', 'delivered');   // اليوم (00:30 بدمشق)
        $order('2026-12-24 22:10:00', 'cancelled');           // ملغى: خارج المبيعات
        $order('2026-12-24 20:00:00', 'preparing');           // مبارح (23:00 بدمشق)
        $order('2026-12-10 10:00:00', 'confirmed');           // قبل أسبوعين
        OrderStatusEvent::create(['order_id' => Order::where('order_status', 'delivered')->value('id'), 'status' => 'delivered']);

        $price = (float) $this->variant('HONEY-05-1000')->base_price;
        $home = app(AdminBoard::class)->home();

        $this->assertSame(['sales' => 3 * $price, 'orders' => 2, 'diff' => 200], $home['today']);
        $this->assertSame(['pending' => 1, 'confirmed' => 1, 'preparing' => 1, 'out_for_delivery' => 0, 'delivered' => 1], array_column($home['stages'], 'count', 'status'));
        $this->assertSame(['اليوم', 3 * $price], [end($home['week'])['label'], end($home['week'])['value']]);
        $week = $home['trends']['week'];
        $this->assertEquals([0, 0, 0, 0, 0, $price, 3 * $price], array_column($week['points'], 'value'));
        $this->assertEquals([4 * $price, 3, 0, null], [$week['total'], $week['orders'], $week['before'], $week['change']]);
        $this->assertEquals([5 * $price, 4], [$home['trends']['month']['total'], $home['trends']['month']['orders']]);
        $this->assertSame([4], array_column($home['best'], 'sold'));
        $this->assertCount(5, $home['latest']);
    }

    public function test_waiting_work_is_counted(): void
    {
        $this->makeBusiness('merchant', 'pending');
        $this->makeBusiness('pharmacist', 'approved');
        $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);
        ProductVariant::where('sku', 'HONEY-05-1000')->update(['stock_quantity' => 0]);
        SupportMessage::create(['reference' => 'S-1', 'idempotency_key' => 'k1', 'full_name' => 'زبون', 'email' => 'a@test.local', 'inquiry_type' => 'other', 'subject' => 'سؤال', 'message' => 'مرحبا', 'status' => 'new']);

        $this->assertSame(['orders' => 1, 'products' => 1, 'business' => 1, 'messages' => 1, 'couriers' => 0, 'suppliers' => 0], app(AdminBoard::class)->counts());
        $this->actingAs($this->makeAdmin())->get('/admin')->assertSee('طلبات بدها تأكيد')->assertSee('data-task="business"', false)->assertDontSee('مكتبك فاضي');
    }

    public function test_arabic_counting(): void
    {
        $say = fn (int $n) => Arabic::count($n, 'طلب', 'طلبين', 'طلبات');
        $this->assertSame(['طلب واحد', 'طلبين', '3 طلبات', '10 طلبات', '11 طلب', '103 طلبات', '1,200 طلب'], array_map($say, [1, 2, 3, 10, 11, 103, 1200]));
    }

    public function test_admin_command_adds_and_promotes(): void
    {
        $this->artisan('store:admin', ['email' => 'Boss@test.local', '--password' => 'secret-pass-1'])->assertSuccessful();
        $this->post('/access/login', ['email' => 'boss@test.local', 'password' => 'secret-pass-1'])->assertRedirect(route('admin.home'));

        $customer = $this->makeCustomer();
        $this->artisan('store:admin', ['email' => $customer->email])->expectsConfirmation("الحساب {$customer->full_name} موجود. تحويله إلى أدمن؟", 'no')->assertFailed();
        $this->assertFalse($customer->fresh()->isAdmin());
    }

    /** في نماذج اللوحة حقل اسمه action، فقراءة form.action ترجّع الحقل بدل العنوان */
    public function test_script_reads_the_form_address_safely(): void
    {
        $this->assertDoesNotMatchRegularExpression('/\bform\.action\b(?! يرجّع)/u', file_get_contents(public_path('js/admin.js')));
    }
}
