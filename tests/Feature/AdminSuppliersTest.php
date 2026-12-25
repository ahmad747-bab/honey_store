<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\SupplierPrice;
use App\Models\SupplyOrder;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminSuppliers;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: الموردون، طلب التوريد، جوابه، والاستلام الذي يحسب الكلفة */
class AdminSuppliersTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private Supplier $supplier;
    private ProductVariant $a;
    private ProductVariant $b;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
        $this->supplier = Supplier::create(['name' => 'مناحل تجربة', 'contact_name' => 'أبو سامر', 'phone' => '0933111222', 'is_active' => true]);
        [$this->a, $this->b] = [$this->variant('HONEY-05-500'), $this->variant('HONEY-05-1000')];
        foreach ([[$this->a, 1000], [$this->b, 2000]] as [$v, $price]) {
            SupplierPrice::create(['supplier_id' => $this->supplier->id, 'product_variant_id' => $v->id, 'unit_price' => $price]);
        }
    }

    private function act(string $url, array $data = [])
    {
        return $this->actingAs($this->admin)->from('/admin/suppliers')->post("/admin/suppliers{$url}", $data);
    }

    /** @param array<int, array{0:int, 1:float}> $lines */
    private function order(array $lines): SupplyOrder
    {
        $this->act('/order', ['supplier' => $this->supplier->id, 'lines' => array_map(fn ($l) => ['quantity' => $l[0], 'price' => $l[1]], $lines)])->assertSessionHasNoErrors();

        return SupplyOrder::with('items')->latest('id')->firstOrFail();
    }

    private function answered(array $lines): SupplyOrder
    {
        $order = $this->order($lines);
        $this->act("/{$order->id}/answer", ['answers' => $order->items->mapWithKeys(fn ($i) => [$i->id => ['answer' => 'agreed']])->all()])->assertSessionHasNoErrors();

        return $order->fresh('items');
    }

    /** @param list<array{0:int, 1:int}> $got */
    private function receive(SupplyOrder $order, array $got, mixed $shipping = null)
    {
        return $this->act("/{$order->id}/receive", ['shipping' => $shipping, 'lines' => $order->items->values()->mapWithKeys(fn ($i, $n) => [$i->id => ['arrived' => $got[$n][0], 'good' => $got[$n][1]]])->all()]);
    }

    public function test_admin_only(): void
    {
        $this->actingAs($this->makeCustomer());
        foreach (['', '/list', '/order'] as $url) {
            $this->get("/admin/suppliers{$url}")->assertForbidden();
        }
        $id = $this->supplier->id;
        foreach (['/list', "/list/{$id}", "/list/{$id}/price", "/list/{$id}/prices", '/order', '/1/answer', '/1/receive', '/1/cancel'] as $url) {
            $this->post("/admin/suppliers{$url}")->assertForbidden();
        }
    }

    public function test_supplier_is_added_edited_and_paused(): void
    {
        $this->act('/list', ['name' => ''])->assertSessionHasErrors('name');
        $this->act('/list', ['name' => 'عبوات الشام', 'phone' => '0944000111', 'city' => 'دمشق'])->assertSessionHas('done');
        $new = Supplier::where('name', 'عبوات الشام')->firstOrFail();
        $this->assertTrue($new->is_active);
        $this->act("/list/{$new->id}", ['name' => 'عبوات الشام', 'city' => 'حمص'])->assertSessionHas('done');
        $this->assertFalse($new->fresh()->is_active);
        $this->assertSame('حمص', $new->fresh()->city);
        $this->get('/admin/suppliers/list')->assertOk()->assertSee('موقوف');
    }

    public function test_price_list_is_added_changed_and_removed(): void
    {
        $c = $this->variant('HONEY-05-250');
        $this->act("/list/{$this->supplier->id}/price", ['size' => $c->id, 'price' => 400])->assertSessionHas('done');
        $this->assertSame(400.0, SupplierPrice::where('product_variant_id', $c->id)->where('supplier_id', $this->supplier->id)->first()->unit_price);
        $this->act("/list/{$this->supplier->id}/price", ['size' => $c->id, 'price' => 0])->assertSessionHasErrors('price');

        $other = Supplier::create(['name' => 'مورد تاني', 'is_active' => true]);
        $foreign = SupplierPrice::create(['supplier_id' => $other->id, 'product_variant_id' => $c->id, 'unit_price' => 10]);
        [$pa, $pb] = $this->supplier->prices()->orderBy('id')->limit(2)->get()->all();
        $this->act("/list/{$this->supplier->id}/prices", ['rows' => [
            $pa->id => ['price' => 1100], $pb->id => ['price' => 1, 'remove' => 1], $foreign->id => ['price' => 1],
        ]])->assertSessionHas('done');
        $this->assertSame(1100.0, $pa->fresh()->unit_price);
        $this->assertNull($pb->fresh());
        $this->assertSame(10.0, $foreign->fresh()->unit_price, 'سعر مورد آخر لا يتغيّر من صفحة هذا المورد');
    }

    public function test_order_keeps_only_asked_lines_and_a_ready_letter(): void
    {
        $order = $this->order([$this->a->id => [100, 1950], $this->b->id => [0, 2000]]);
        $this->assertCount(1, $order->items);
        $this->assertSame([100, 1950.0], [$order->items[0]->quantity, $order->items[0]->asked_price]);
        $letter = app(AdminSuppliers::class)->order($order->id)['whatsapp'];
        $this->assertStringContainsString('963933111222', $letter);
        $this->assertStringContainsString('100 مرطبان، المرطبان بـ 1,950 ليرة', urldecode($letter));
        $this->get("/admin/suppliers?supply={$order->id}")->assertOk()->assertSee('شو جاوب المورد؟')->assertSee('ابعت الطلبية بواتساب');
        $this->assertSame(1, app(AdminBoard::class)->counts()['suppliers']);
    }

    public function test_empty_paused_or_foreign_orders_are_refused(): void
    {
        $line = fn ($id, $n = 1) => ['supplier' => $this->supplier->id, 'lines' => [$id => ['quantity' => $n, 'price' => 100]]];
        $this->act('/order', $line($this->a->id, 0))->assertSessionHasErrors('supply');
        $this->act('/order', $line($this->variant('HONEY-05-250')->id))->assertSessionHasErrors('supply');
        $this->supplier->update(['is_active' => false]);
        $this->act('/order', $line($this->a->id))->assertSessionHasErrors('supply');
        $this->assertSame(0, SupplyOrder::count());
    }

    public function test_answer_is_once_and_updates_the_price_list(): void
    {
        $order = $this->order([$this->a->id => [24, 1000], $this->b->id => [6, 2000]]);
        [$ia, $ib] = $order->items->all();
        $this->act("/{$order->id}/answer", ['answers' => [$ia->id => ['answer' => 'other_price'], $ib->id => ['answer' => 'agreed']]])->assertSessionHasErrors('supply');
        $this->act("/{$order->id}/answer", ['answers' => [$ia->id => ['answer' => 'agreed']]])->assertSessionHasErrors('supply');
        $this->assertSame('sent', $order->fresh()->status);
        $this->assertNull($ia->fresh()->answer, 'جواب ناقص لا يُحفظ نصفه');

        $this->act("/{$order->id}/answer", ['answers' => [$ia->id => ['answer' => 'other_price', 'price' => 1100], $ib->id => ['answer' => 'unavailable']]])->assertSessionHas('done');
        $this->assertSame(['answered', 1100.0, null], [$order->fresh()->status, $ia->fresh()->final_price, $ib->fresh()->final_price]);
        $this->assertSame(1100.0, SupplierPrice::where('product_variant_id', $this->a->id)->where('supplier_id', $this->supplier->id)->value('unit_price'));
        $this->act("/{$order->id}/answer", ['answers' => [$ia->id => ['answer' => 'agreed'], $ib->id => ['answer' => 'agreed']]])->assertSessionHasErrors('supply');
        $this->get("/admin/suppliers?supply={$order->id}")->assertOk()->assertSee('26,400')->assertSee('وصلت البضاعة؟');
    }

    public function test_nothing_available_cancels_the_order(): void
    {
        $order = $this->order([$this->a->id => [24, 1000]]);
        $this->act("/{$order->id}/answer", ['answers' => [$order->items[0]->id => ['answer' => 'unavailable']]])->assertSessionHas('done');
        $this->assertSame('cancelled', $order->fresh()->status);
        $this->receive($order, [[24, 24]])->assertSessionHasErrors('supply');
    }

    public function test_receiving_adds_stock_and_shares_shipping_by_value(): void
    {
        $this->a->update(['stock_quantity' => 5, 'cost_price' => null]);
        $this->b->update(['stock_quantity' => 10, 'cost_price' => 1000]);
        $order = $this->answered([$this->a->id => [24, 1000], $this->b->id => [6, 2000]]);

        // a: 24000 لـ 24 مرطبان، انكسر منها 4. b: 12000 لـ 6 مرطبانات. الشحن 3600: لـ a ثلثاه 2400، ولـ b ثلثه 1200
        $this->receive($order, [[24, 20], [6, 6]], 3600)->assertSessionHas('done');
        [$ia, $ib] = $order->fresh('items')->items->all();
        $this->assertSame([1320.0, 2200.0], [$ia->unit_cost, $ib->unit_cost]);
        $this->assertSame([25, 16], [$this->a->fresh()->stock_quantity, $this->b->fresh()->stock_quantity]);
        $this->assertSame(1320.0, (float) $this->a->fresh()->cost_price, 'أول كلفة حقيقية تحل محل التقديرية');
        $this->assertSame(1450.0, (float) $this->b->fresh()->cost_price, '(10×1000 + 6×2200) ÷ 16');
        $this->assertSame(39600.0, (float) app(AdminSuppliers::class)->order($order->id)['total']);
        $this->receive($order, [[24, 20], [6, 6]])->assertSessionHasErrors('supply');
        $this->assertSame(25, $this->a->fresh()->stock_quantity, 'الاستلام مرة واحدة');
    }

    public function test_wrong_receiving_numbers_change_nothing(): void
    {
        $order = $this->answered([$this->a->id => [24, 1000]]);
        $stock = $this->a->fresh()->stock_quantity;
        $this->receive($order, [[24, 25]])->assertSessionHasErrors('supply');
        $this->receive($order, [[24, 0]])->assertSessionHasErrors('supply');
        $this->act("/{$order->id}/receive", ['lines' => [999999 => ['arrived' => 1, 'good' => 1]]])->assertSessionHasErrors('supply');
        $this->assertSame([$stock, 'answered'], [$this->a->fresh()->stock_quantity, $order->fresh()->status]);
    }

    public function test_open_order_can_be_cancelled_but_not_a_received_one(): void
    {
        $order = $this->answered([$this->a->id => [12, 1000]]);
        $this->act("/{$order->id}/cancel")->assertSessionHas('done');
        $done = $this->answered([$this->a->id => [12, 1000]]);
        $this->receive($done, [[12, 12]]);
        $this->act("/{$done->id}/cancel")->assertSessionHasErrors('supply');
        $this->assertSame(['cancelled', 'received'], [$order->fresh()->status, $done->fresh()->status]);
    }

    public function test_sold_out_size_opens_the_cheapest_supplier(): void
    {
        $this->a->update(['stock_quantity' => 0]);
        $cheap = Supplier::create(['name' => 'الأرخص', 'is_active' => true]);
        SupplierPrice::create(['supplier_id' => $cheap->id, 'product_variant_id' => $this->a->id, 'unit_price' => 900]);
        $link = "/admin/suppliers/order?variant={$this->a->id}";
        $this->actingAs($this->admin)->get("/admin/products?product={$this->a->product_id}")->assertOk()->assertSee('اطلب من المورد')->assertSee("variant={$this->a->id}");
        $page = $this->get($link)->assertOk();
        $page->assertViewHas('supplier', $cheap->id);
        $this->assertSame(1, $page->viewData('lines')[0]['quantity']);
        $this->get('/admin/suppliers/order?variant=' . $this->variant('HONEY-05-250')->id)->assertOk()->assertSee('ما في مورد عنده');
    }

    public function test_live_stamp_moves_with_supply_changes(): void
    {
        $board = app(AdminBoard::class);
        $first = $board->stamp();
        $order = $this->order([$this->a->id => [12, 1000]]);
        $this->assertNotSame($first, $second = $board->stamp());
        $this->act("/{$order->id}/cancel");
        $this->assertNotSame($second, $board->stamp());
    }
}
