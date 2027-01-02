<?php

namespace Tests\Feature;

use App\Models\CourierSettlement;
use App\Models\Order;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminCouriers;
use App\Services\Store\Contracts\OrderService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: المندوبون، التوزيع حسب المنطقة، والكاش */
class AdminCouriersTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private User $courier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
        $this->courier = $this->makeCustomer(['role' => 'courier', 'first_name' => 'سامر', 'phone' => '0933000111']);
    }

    private function act(string $url, array $data = [])
    {
        return $this->actingAs($this->admin)->from('/admin/couriers')->post("/admin/couriers{$url}", $data);
    }

    private function preparing(string $area = 'المزة', array $extra = []): Order
    {
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1], ['area' => $area] + $extra);
        app(OrderService::class)->setStatus($order->id, 'preparing');

        return $order->fresh();
    }

    private function deliver(Order $order): void
    {
        foreach (['preparing', 'out_for_delivery', 'delivered'] as $status) {
            app(OrderService::class)->setStatus($order->id, $status);
        }
    }

    public function test_admin_only(): void
    {
        $this->actingAs($this->courier);
        foreach (['', '/areas'] as $url) {
            $this->get("/admin/couriers{$url}")->assertForbidden();
        }
        foreach (['', '/areas', "/{$this->courier->id}", "/{$this->courier->id}/cash"] as $url) {
            $this->post("/admin/couriers{$url}")->assertForbidden();
        }
    }

    public function test_new_courier_can_sign_in_and_bad_data_is_refused(): void
    {
        $data = ['name' => 'أحمد علي الخطيب', 'phone' => '0944555666', 'email' => 'New.Courier@test.local', 'password' => 'courier-pass'];
        $this->act('', ['phone' => '123'] + $data)->assertSessionHasErrors('phone');
        $this->act('', ['password' => 'short'] + $data)->assertSessionHasErrors('password');
        $this->act('', $data)->assertSessionHas('done');
        $new = User::where('email', 'new.courier@test.local')->firstOrFail();
        $this->assertSame(['courier', 'أحمد', 'علي الخطيب', true], [$new->role, $new->first_name, $new->last_name, $new->is_active]);
        $this->assertTrue(password_verify('courier-pass', $new->password));
        $this->act('', ['email' => 'NEW.courier@test.local'] + $data)->assertSessionHasErrors('courier');
        $this->get("/admin/couriers?courier={$new->id}")->assertOk()->assertSee('أحمد علي الخطيب')->assertSee('ما معه طلبات هلأ');
    }

    public function test_orders_are_grouped_by_area_and_given_together(): void
    {
        $a = $this->preparing('الميدان');
        $b = $this->preparing('حي الميدان');
        $c = $this->preparing('برزة');
        $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);   // جديد لم يتأكد: لا يظهر هنا
        $busy = $this->preparing('ميدان');
        $this->act('/areas', ['orders' => [$busy->id], 'courier' => $this->courier->id])->assertSessionHas('done');
        $free = $this->makeCustomer(['role' => 'courier', 'first_name' => 'فاضي']);

        $areas = app(AdminCouriers::class)->areas();
        $this->assertSame([[$a->id, $b->id], [$c->id]], array_map(fn ($x) => array_column($x['orders'], 'id'), $areas));
        $this->assertSame([$this->courier->id, true], [$areas[0]['suggest'], $areas[0]['near']], 'معه طلب بنفس المنطقة');
        $this->assertSame([$free->id, false], [$areas[1]['suggest'], $areas[1]['near']], 'الأقل حملاً');
        $this->assertSame(3, app(AdminBoard::class)->counts()['couriers']);

        $this->get('/admin/couriers/areas')->assertOk()->assertSee('سلّمه الطلبات');
        $this->act('/areas', ['courier' => $this->courier->id])->assertSessionHasErrors('orders');
        $this->act('/areas', ['orders' => [$a->id, $b->id], 'courier' => $this->courier->id])->assertSessionHas('done');
        $this->assertSame([3, 0], [app(AdminCouriers::class)->find($this->courier->id)['open'], app(AdminCouriers::class)->find($free->id)['open']]);
        $this->act('/areas', ['orders' => [$c->id], 'courier' => $this->admin->id])->assertSessionHasErrors();
        $this->assertNull($c->delivery->fresh()->courier_id);
    }

    public function test_cash_follows_the_courier_until_he_hands_it_over(): void
    {
        $one = $this->preparing();
        $two = $this->preparing();
        $sham = $this->preparing('المزة', ['payment_method' => 'sham_cash']);
        $this->act('/areas', ['orders' => [$one->id, $two->id, $sham->id], 'courier' => $this->courier->id]);
        $this->assertSame(0.0, app(AdminCouriers::class)->find($this->courier->id)['cash']);
        $this->deliver($one);
        $this->deliver($sham);
        $price = (float) $one->total_price;
        $row = app(AdminCouriers::class)->find($this->courier->id);
        $this->assertSame([$price, [$one->id], 2], [$row['cash'], array_column($row['cashOrders'], 'id'), $row['done']], 'شام كاش ليس مع المندوب');
        $this->get("/admin/couriers?courier={$this->courier->id}")->assertSee('استلمتهم منه');

        $this->deliver($two);   // وصل طلب ثانٍ بعدما فتح الأدمن الصفحة
        $this->act("/{$this->courier->id}/cash", ['seen' => $price])->assertSessionHasErrors('courier');
        $this->act("/{$this->courier->id}/cash", ['seen' => 2 * $price])->assertSessionHas('done');
        $this->assertSame([2 * $price, 2], [CourierSettlement::first()->amount, CourierSettlement::first()->orders_count]);
        $this->assertSame(0.0, app(AdminCouriers::class)->find($this->courier->id)['cash']);
        $this->act("/{$this->courier->id}/cash", ['seen' => 0])->assertSessionHasErrors('courier');
        $this->assertSame(1, CourierSettlement::count());
    }

    public function test_courier_with_work_or_cash_is_not_switched_off(): void
    {
        $form = ['name' => 'سامر الجديد', 'phone' => '0933000222'];
        $order = $this->preparing();
        $this->act('/areas', ['orders' => [$order->id], 'courier' => $this->courier->id]);
        $this->act("/{$this->courier->id}", $form)->assertSessionHasErrors('courier');
        $this->deliver($order);
        $this->act("/{$this->courier->id}", $form)->assertSessionHasErrors('courier');
        $this->act("/{$this->courier->id}/cash", ['seen' => (float) $order->total_price]);
        $this->courier->createToken('honeyflow-app');
        $this->act("/{$this->courier->id}", $form)->assertSessionHas('done');
        $fresh = $this->courier->fresh();
        $this->assertSame([false, 'سامر', '0933000222', 0], [$fresh->is_active, $fresh->first_name, $fresh->phone, $fresh->tokens()->count()]);
        $this->assertNotContains($fresh->id, array_column(app(AdminCouriers::class)->available(), 'id'));
        $this->act("/{$this->courier->id}", $form + ['is_active' => 1, 'password' => 'brand-new-pass'])->assertSessionHas('done');
        $this->assertTrue(password_verify('brand-new-pass', $this->courier->fresh()->password));
    }

    public function test_order_moves_to_another_courier_from_his_page(): void
    {
        $other = $this->makeCustomer(['role' => 'courier', 'first_name' => 'تاني']);
        $order = $this->preparing();
        $this->act('/areas', ['orders' => [$order->id], 'courier' => $this->courier->id]);
        $this->get("/admin/couriers?courier={$this->courier->id}")->assertSee('انقله لمندوب تاني')->assertSee("#{$order->id}");
        $this->post("/admin/orders/{$order->id}/courier", ['courier' => $other->id])->assertSessionHas('done');
        $this->assertSame([0, 1], array_map(fn ($u) => app(AdminCouriers::class)->find($u->id)['open'], [$this->courier, $other]));
    }
}
