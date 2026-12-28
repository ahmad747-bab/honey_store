<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminOrders;
use Illuminate\Support\Facades\Cache;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: صفحة الطلبات، الخطوات، العمل الجماعي، مكتبي، والتحديث الحي */
class AdminOrdersTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
    }

    private function order(array $extra = [], ?User $customer = null): Order
    {
        return $this->placeOrder($customer ?? $this->makeCustomer(), ['HONEY-05-500' => 2], $extra);
    }

    private function courier(string $name = 'محمود'): User
    {
        return $this->makeCustomer(['role' => 'courier', 'first_name' => $name, 'last_name' => 'ديب']);
    }

    private function act(string $url, array $data = [])
    {
        return $this->actingAs($this->admin)->from('/admin/orders')->post("/admin/orders/{$url}", $data);
    }

    private function stock(): int
    {
        return (int) $this->variant('HONEY-05-500')->stock_quantity;
    }

    public function test_every_address_is_for_the_admin_only(): void
    {
        $order = $this->order();
        auth()->logout();
        $posts = ['orders/bulk', "orders/{$order->id}/advance", "orders/{$order->id}/payment", "orders/{$order->id}/courier", "orders/{$order->id}/cancel"];
        foreach (['orders', 'orders/waiting', 'live'] as $url) {
            $this->get("/admin/{$url}")->assertRedirect(route('auth.access'));
        }
        $this->actingAs($order->user);
        foreach (['orders', 'orders/waiting', 'live'] as $url) {
            $this->get("/admin/{$url}")->assertForbidden();
        }
        foreach ($posts as $url) {
            $this->post("/admin/{$url}", ['from' => 'pending', 'action' => 'prepare', 'ids' => [$order->id]])->assertForbidden();
        }
        $this->assertSame('pending', $order->fresh()->order_status);
    }

    public function test_order_walks_every_step_until_delivered(): void
    {
        $order = $this->order();
        $courier = $this->courier();

        $this->act("{$order->id}/advance", ['from' => 'pending'])->assertRedirect('/admin/orders')->assertSessionHas('done', "الطلب #{$order->id} صار قيد التجهيز.");
        // بدون مندوب ما بيطلع
        $this->act("{$order->id}/advance", ['from' => 'preparing'])->assertSessionHasErrors(['order' => 'اختار المندوب أول.']);
        $this->assertSame('preparing', $order->fresh()->order_status);

        $this->act("{$order->id}/advance", ['from' => 'preparing', 'courier' => $courier->id])->assertSessionHas('done', "الطلب #{$order->id} طلع مع محمود ديب.");
        $delivery = $order->delivery()->first();
        $this->assertSame([$courier->id, $this->admin->id, 'on_the_way'], [$delivery->courier_id, $delivery->assigned_by, $delivery->delivery_status]);

        $this->act("{$order->id}/advance", ['from' => 'out_for_delivery'])->assertSessionHas('done');
        $this->assertSame(['delivered', 'paid'], [$order->fresh()->order_status, $order->payment->fresh()->status]);
        $this->assertSame(['pending', 'preparing', 'out_for_delivery', 'delivered'], OrderStatusEvent::where('order_id', $order->id)->orderBy('id')->pluck('status')->all());

        $this->act("{$order->id}/cancel", ['from' => 'out_for_delivery', 'reason' => AdminOrders::CANCEL_REASONS[0]])->assertSessionHasErrors('order');
    }

    /** الأدمن شايف الطلب جديد، والزبون لغى قبله بلحظة */
    public function test_stale_page_cannot_change_an_order_that_moved(): void
    {
        $order = $this->order();
        $this->actingAs($order->user)->post("/account/orders/{$order->id}/cancel");
        $stock = $this->stock();

        $this->act("{$order->id}/advance", ['from' => 'pending'])->assertSessionHasErrors(['order' => "الطلب #{$order->id} تغيّر قبل لحظة، وحالته هلأ «ملغى»."]);
        $this->act("{$order->id}/cancel", ['from' => 'pending', 'reason' => AdminOrders::CANCEL_REASONS[0]])->assertSessionHasErrors('order');
        $this->assertSame(['cancelled', $stock], [$order->fresh()->order_status, $this->stock()]);
        $this->act('999999/advance', ['from' => 'pending'])->assertSessionHasErrors(['order' => 'ما في طلب برقم #999999.']);
    }

    /** كبستين ورا بعض على نفس الزر: خطوة وحدة، مو خطوتين */
    public function test_double_click_moves_one_step(): void
    {
        $order = $this->order();
        $this->act("{$order->id}/advance", ['from' => 'pending']);
        $this->act("{$order->id}/advance", ['from' => 'pending'])->assertSessionHasErrors('order');
        $this->assertSame('preparing', $order->fresh()->order_status);
    }

    public function test_cancel_returns_stock_and_keeps_the_reason(): void
    {
        $before = $this->stock();
        $order = $this->order(['payment_method' => 'sham_cash']);
        $this->act("{$order->id}/payment")->assertSessionHas('done');
        $payment = $order->payment->fresh();
        $this->assertSame(['paid', $this->admin->id], [$payment->status, $payment->collected_by]);
        $this->assertNotNull($payment->paid_at);

        $this->act("{$order->id}/cancel", ['from' => 'pending'])->assertSessionHasErrors('reason');
        $this->act("{$order->id}/cancel", ['from' => 'pending', 'reason' => 'سبب من برا القائمة'])->assertSessionHasErrors('reason');
        $this->act("{$order->id}/cancel", ['from' => 'pending', 'reason' => 'الزبون غيّر رأيه'])->assertSessionHas('done', "انلغى الطلب #{$order->id} ورجعت الكمية للمخزون. باقي ترجّع 4,200 ليرة للزبون.");
        // الدفعة تبقى ديناً للزبون لحتى يقول الأدمن إنه رجّعها
        $this->assertSame(['cancelled', 'paid', $before], [$order->fresh()->order_status, $payment->fresh()->status, $this->stock()]);
        $this->actingAs($this->admin)->get("/admin/orders?order={$order->id}")->assertSee('الزبون غيّر رأيه')->assertSee('رجّعت المبلغ');
        $this->act("{$order->id}/refund")->assertSessionHas('done');
        $this->assertSame('refunded', $payment->fresh()->status);
        $this->actingAs($this->admin)->get("/admin/orders?order={$order->id}")->assertSee('رجعت مصاريه')->assertDontSee('رجّعت المبلغ');
    }

    public function test_sham_cash_payment_rules(): void
    {
        $cash = $this->order();
        $this->act("{$cash->id}/payment")->assertSessionHasErrors('order');
        $this->assertSame('pending', $cash->payment->fresh()->status);

        $sham = $this->order(['payment_method' => 'sham_cash']);
        $this->actingAs($this->admin)->get("/admin/orders?order={$sham->id}")->assertSee('دفعة شام كاش ما تأكدت لسا')->assertSee('وصلت الدفعة، بلّش التجهيز')->assertSee('بلّش التجهيز والدفعة بعدين');
        $this->act("{$sham->id}/advance", ['from' => 'pending', 'paid' => '1'])->assertSessionHas('done');
        $this->assertSame(['preparing', 'paid'], [$sham->fresh()->order_status, $sham->payment->fresh()->status]);
        $this->act("{$sham->id}/payment")->assertSessionHasErrors('order');   // مؤكدة من قبل
    }

    public function test_prepare_all_leaves_unpaid_transfers_aside(): void
    {
        $ready = [$this->order()->id, $this->order()->id];
        $sham = $this->order(['payment_method' => 'sham_cash']);

        $this->actingAs($this->admin)->get('/admin/orders/waiting')->assertSee('بلّش تجهيز طلبين؟')->assertSee('على جنب: طلب واحد');
        $this->act('bulk', ['action' => 'prepare', 'ids' => [...$ready, $sham->id]])
            ->assertSessionHas('done', "صار قيد التجهيز طلبين. تخطّينا طلب واحد: #{$sham->id} دفعته ما تأكدت.");
        $this->assertSame(['preparing', 'preparing', 'pending'], Order::orderBy('id')->pluck('order_status')->all());

        $this->act('bulk', ['action' => 'prepare', 'ids' => [$sham->id]])->assertSessionHasErrors('order')->assertSessionMissing('done');
        $this->act('bulk', ['action' => 'prepare'])->assertSessionHasErrors('ids');
        $this->act('bulk', ['action' => 'delete', 'ids' => $ready])->assertSessionHasErrors('action');
    }

    public function test_bulk_prepare_and_handover_skip_what_does_not_fit(): void
    {
        [$a, $b, $c] = [$this->order(), $this->order(), $this->order()];
        $courier = $this->courier();
        $this->act('bulk', ['action' => 'prepare', 'ids' => [$a->id, $b->id]])->assertSessionHas('done');
        $this->act('bulk', ['action' => 'handover', 'ids' => [$c->id], 'courier' => $courier->id])->assertSessionHasErrors('order');   // لسا جديد
        $this->assertSame(['preparing', 'preparing', 'pending'], Order::orderBy('id')->pluck('order_status')->all());

        $this->act('bulk', ['action' => 'handover', 'ids' => [$a->id, $b->id]])->assertSessionHasErrors('courier');
        $this->act('bulk', ['action' => 'handover', 'ids' => [$a->id, $b->id], 'courier' => $this->makeCustomer()->id])->assertSessionHasErrors('order');
        $this->act('bulk', ['action' => 'handover', 'ids' => [$a->id, $b->id], 'courier' => $courier->id])->assertSessionHas('done', 'طلع مع المندوب طلبين.');
        $this->assertSame([['id' => $courier->id, 'name' => 'محمود ديب', 'open' => 2]], app(AdminOrders::class)->couriers());
    }

    public function test_courier_can_be_set_early_and_changed(): void
    {
        $order = $this->order();
        [$first, $second] = [$this->courier(), $this->courier('أحمد')];
        $this->act("{$order->id}/courier", ['courier' => $first->id])->assertSessionHasErrors('order');   // لسا ما بلّش تجهيزه
        $this->act("{$order->id}/advance", ['from' => 'pending']);
        $this->act("{$order->id}/courier", ['courier' => $first->id])->assertSessionHas('done');
        $this->assertSame('preparing', $order->fresh()->order_status);

        $key = 'courier-tracking:' . $order->delivery()->value('id');
        Cache::put($key, ['active' => true]);
        $this->act("{$order->id}/courier", ['courier' => $second->id])->assertSessionHas('done', "الطلب #{$order->id} صار مع أحمد ديب.");
        $this->assertSame($second->id, $order->delivery()->value('courier_id'));
        $this->assertNull(Cache::get($key));

        // المندوب معيّن من قبل: التسليم ما بيحتاج اختيار جديد
        $this->act("{$order->id}/advance", ['from' => 'preparing'])->assertSessionHas('done', "الطلب #{$order->id} طلع مع أحمد ديب.");
    }

    public function test_filters_and_search(): void
    {
        $sara = $this->makeCustomer(['first_name' => 'سارة', 'last_name' => 'الخطيب', 'phone' => '0933123456']);
        $hers = $this->order([], $sara);
        $other = $this->order(['payment_method' => 'sham_cash']);
        $late = $this->order();
        OrderStatusEvent::where('order_id', $late->id)->update(['created_at' => now()->subHours(4)]);
        $ids = fn (string $filter, string $q = '') => collect(app(AdminOrders::class)->page($filter, $q)->items())->pluck('id')->all();

        $this->assertSame([$late->id, $other->id, $hers->id], $ids('all'));
        $this->assertSame([$late->id], $ids('late'));
        $this->assertSame([$other->id], $ids('unpaid'));
        $this->assertSame([], $ids('delivered'));
        foreach (['سارة', 'سارة الخط', "#{$hers->id}", '0933123456', '٠٩٣٣١٢٣٤٥٦', '3312345'] as $q) {
            $this->assertContains($hers->id, $ids('all', $q), $q);
        }
        $this->assertSame([], $ids('all', '%'));
        $this->assertSame(['all' => 3, 'pending' => 3, 'late' => 1, 'unpaid' => 1], array_intersect_key(app(AdminOrders::class)->counts(), ['all' => 0, 'pending' => 0, 'late' => 0, 'unpaid' => 0]));

        $this->actingAs($this->admin)->get('/admin/orders?status=late')->assertOk()->assertSee('data-row="' . $late->id . '"', false)->assertDontSee('data-row="' . $hers->id . '"', false);
        $this->get('/admin/orders?status=غلط&order=999999')->assertOk()->assertSee('ما في طلب برقم #999999');
        $this->get("/admin/orders?order={$hers->id}")->assertSee('tel:0933123456', false)->assertSee('wa.me/963933123456', false)->assertSee('أول طلب إله');
    }

    public function test_customer_text_is_escaped(): void
    {
        $order = $this->order(['delivery_notes' => '<script>x</script>'], $this->makeCustomer(['first_name' => '<b>سارة</b>']));
        $this->actingAs($this->admin)->get("/admin/orders?order={$order->id}")->assertDontSee('<script>x</script>', false)->assertDontSee('<b>سارة</b>', false);
    }

    public function test_live_stamp_moves_with_every_change(): void
    {
        $this->order();
        $live = fn () => $this->actingAs($this->admin)->getJson('/admin/live')->assertOk()->json('stamp');
        $calm = $live();
        $this->assertSame($calm, $live());

        $second = $this->order();
        $now = $live();
        $this->assertNotSame($calm, $now);

        // كل تغيير يعني الأدمن يغيّر البصمة: حالة، دفعة، مندوب، مخزون
        $stamps = [$now];
        $changes = [
            fn () => $this->act("{$second->id}/advance", ['from' => 'pending']),
            fn () => $this->act("{$second->id}/courier", ['courier' => $this->courier()->id]),
            fn () => $second->payment()->update(['status' => 'paid']),
            fn () => ProductVariant::where('sku', 'HONEY-05-1000')->update(['stock_quantity' => 0]),
        ];
        foreach ($changes as $change) {
            $change();
            $stamps[] = app(AdminBoard::class)->stamp();
        }
        $this->assertCount(5, array_unique($stamps));
    }

    public function test_desk_lists_work_by_importance(): void
    {
        $this->order();
        $sham = $this->order(['payment_method' => 'sham_cash']);
        OrderStatusEvent::where('order_id', $sham->id)->update(['created_at' => now()->subDay()]);

        $this->assertSame(['orders' => 2, 'unpaid' => 1, 'late' => 1], array_column(app(AdminBoard::class)->desk(), 'count', 'key'));
        $this->actingAs($this->admin)->get('/admin')->assertSee('بلّش تجهيزهم')->assertSee('مكتبي')->assertSee(route('admin.orders', ['status' => 'late']), false);
    }

    public function test_list_does_not_query_per_order(): void
    {
        foreach (range(1, 4) as $_) {
            $this->order();
        }
        $queries = 0;
        \DB::listen(function () use (&$queries) { $queries++; });
        app(AdminOrders::class)->page();
        $this->assertLessThanOrEqual(8, $queries);
    }
}
