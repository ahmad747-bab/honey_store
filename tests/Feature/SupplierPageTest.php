<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\SupplierPrice;
use App\Models\SupplyOrder;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminNews;
use App\Services\Admin\AdminSuppliers;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** صفحة المورد: رابط خاص بلا حساب، يجاوب منه على طلب التوريد ويعدّل أسعاره */
class SupplierPageTest extends TestCase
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
        $this->supplier = Supplier::create(['name' => 'منحلة رقم 1', 'contact_name' => 'أبو سامر', 'phone' => '0933111222', 'is_active' => true]);
        [$this->a, $this->b] = [$this->variant('HONEY-05-500'), $this->variant('HONEY-05-1000')];
        foreach ([[$this->a, 1000], [$this->b, 2000]] as [$v, $price]) {
            SupplierPrice::create(['supplier_id' => $this->supplier->id, 'product_variant_id' => $v->id, 'unit_price' => $price]);
        }
    }

    private function url(string $path = '', ?Supplier $supplier = null): string
    {
        return '/supplier/' . ($supplier ?? $this->supplier)->token . $path;
    }

    private function order(?string $notes = null): SupplyOrder
    {
        $id = app(AdminSuppliers::class)->place($this->supplier->id, [$this->a->id => ['quantity' => 24, 'price' => 1150.0], $this->b->id => ['quantity' => 6, 'price' => 2000.0]], $notes, $this->admin);

        return SupplyOrder::with('items')->findOrFail($id);
    }

    /** @param list<array{0:string, 1?:mixed}> $said */
    private function say(SupplyOrder $order, array $said, ?Supplier $as = null)
    {
        return $this->post($this->url("/answer/{$order->id}", $as), ['answers' => $order->items->values()->mapWithKeys(fn ($i, $n) => [$i->id => ['answer' => $said[$n][0], 'price' => $said[$n][1] ?? null]])->all()]);
    }

    public function test_page_opens_without_an_account_and_hides_store_numbers(): void
    {
        $this->a->update(['stock_quantity' => 7391, 'base_price' => 8264, 'cost_price' => 5173]);
        $this->order('بدنا ياها قبل الخميس');
        $this->get($this->url())->assertOk()->assertSee('أهلين أبو سامر')->assertSee('بدو جوابك')->assertSee('24 مرطبان')->assertSee('1,150')->assertSee('بدنا ياها قبل الخميس')->assertSee('ابعت جوابي للمتجر')
            ->assertDontSee('7391')->assertDontSee('7,391')->assertDontSee('8264')->assertDontSee('8,264')->assertDontSee('5173')->assertDontSee('وبتنباع');
        $this->get('/supplier/wrong')->assertNotFound();
        $this->get('/supplier/wrong/stamp')->assertNotFound();
        $this->post('/supplier/wrong/prices', ['rows' => [1 => ['price' => 1]]])->assertNotFound();
        $this->assertNotSame($this->supplier->token, Supplier::create(['name' => 'تاني', 'is_active' => true])->token);
    }

    public function test_agreeing_reaches_the_dashboard(): void
    {
        $order = $this->order();
        $this->say($order, [['agreed'], ['agreed']])->assertRedirect($this->url())->assertSessionHas('done');
        $this->assertSame(['answered', 'supplier'], [$order->fresh()->status, $order->fresh()->answered_by]);
        $this->get($this->url())->assertOk()->assertSee('متفقين عالطلبية')->assertDontSee('ابعت جوابي للمتجر');
        $this->actingAs($this->admin)->get("/admin/suppliers?supply={$order->id}")->assertOk()->assertSee('المورد جاوب بنفسه من صفحته.')->assertSee('وصلت البضاعة؟');
    }

    public function test_other_price_waits_for_the_store(): void
    {
        $order = $this->order();
        $this->say($order, [['other_price', 1100], ['unavailable']])->assertSessionHas('done');
        $this->assertSame('priced', $order->fresh()->status);
        $this->assertSame(1100.0, SupplierPrice::where('product_variant_id', $this->a->id)->where('supplier_id', $this->supplier->id)->value('unit_price'));
        $this->get($this->url())->assertSee('ناطر موافقة المتجر');

        $this->actingAs($this->admin)->get('/admin')->assertOk()->assertSee('موردين عطوا سعر تاني');
        $this->get("/admin/suppliers?supply={$order->id}")->assertOk()->assertSee('موافق على السعر')->assertSee('1,100')->assertSee('26,400')->assertDontSee('وصلت البضاعة؟');
        $this->post("/admin/suppliers/{$order->id}/receive", ['lines' => [$order->items[0]->id => ['arrived' => 24, 'good' => 24]]])->assertSessionHasErrors('supply');
        $this->post("/admin/suppliers/{$order->id}/accept")->assertSessionHas('done');
        $this->assertSame('answered', $order->fresh()->status);
        $this->post("/admin/suppliers/{$order->id}/accept")->assertSessionHasErrors('supply');
        $this->get($this->url())->assertSee('متفقين عالطلبية');
    }

    public function test_store_can_refuse_the_other_price(): void
    {
        $order = $this->order();
        $this->say($order, [['other_price', 9900], ['agreed']]);
        $this->actingAs($this->admin)->post("/admin/suppliers/{$order->id}/cancel")->assertSessionHas('done');
        $this->get($this->url())->assertSee('هالطلب انلغى');
        $this->say($order, [['agreed'], ['agreed']])->assertSessionHasErrors('supply');
        $this->assertSame('cancelled', $order->fresh()->status);
    }

    public function test_same_price_written_again_is_an_agreement(): void
    {
        $order = $this->order();
        $this->say($order, [['other_price', 1150], ['agreed']]);
        $this->assertSame(['answered', 'agreed'], [$order->fresh()->status, $order->items[0]->fresh()->answer]);
    }

    public function test_answer_is_once_complete_and_only_for_his_own_order(): void
    {
        $order = $this->order();
        $other = Supplier::create(['name' => 'مورد تاني', 'is_active' => true]);
        $this->say($order, [['agreed'], ['agreed']], $other)->assertSessionHasErrors('supply');
        $this->say($order, [['agreed'], ['other_price']])->assertSessionHasErrors('supply');
        $this->post($this->url("/answer/{$order->id}"), ['answers' => [$order->items[0]->id => ['answer' => 'agreed']]])->assertSessionHasErrors('supply');
        $this->post($this->url("/answer/{$order->id}"), [])->assertSessionHasErrors('answers');
        $this->assertSame(['sent', null], [$order->fresh()->status, $order->items[0]->fresh()->answer]);

        $this->say($order, [['agreed'], ['agreed']])->assertSessionHas('done');
        $this->say($order, [['unavailable'], ['unavailable']])->assertSessionHasErrors('supply');
        $this->assertSame('answered', $order->fresh()->status);
    }

    public function test_nothing_available_cancels_the_order(): void
    {
        $order = $this->order();
        $this->say($order, [['unavailable'], ['unavailable']])->assertSessionHas('done');
        $this->assertSame('cancelled', $order->fresh()->status);
    }

    public function test_supplier_keeps_his_own_price_list(): void
    {
        $c = $this->variant('HONEY-05-250');
        $this->post($this->url('/price'), ['size' => $c->id, 'price' => 471])->assertRedirect($this->url())->assertSessionHas('done');
        $this->post($this->url('/price'), ['size' => $c->id, 'price' => 0])->assertSessionHasErrors('price');
        $other = Supplier::create(['name' => 'مورد تاني', 'is_active' => true]);
        $foreign = SupplierPrice::create(['supplier_id' => $other->id, 'product_variant_id' => $c->id, 'unit_price' => 10]);
        [$pa, $pb] = $this->supplier->prices()->orderBy('id')->limit(2)->get()->all();
        $this->post($this->url('/prices'), ['rows' => [$pa->id => ['price' => 1100], $pb->id => ['price' => 1, 'remove' => 1], $foreign->id => ['price' => 1]]])->assertSessionHas('done');
        $this->assertSame([1100.0, null, 10.0], [$pa->fresh()->unit_price, $pb->fresh(), $foreign->fresh()->unit_price]);
        $this->actingAs($this->admin)->get("/admin/suppliers/list?supplier={$this->supplier->id}")->assertOk()->assertSee('471');
    }

    public function test_dashboard_hears_an_answer_from_the_page_only(): void
    {
        $heard = fn () => array_values(array_filter(app(AdminNews::class)->list($this->admin), fn ($n) => $n['kind'] === 'supply'));
        $mine = $this->order();
        $this->actingAs($this->admin)->post("/admin/suppliers/{$mine->id}/answer", ['answers' => $mine->items->mapWithKeys(fn ($i) => [$i->id => ['answer' => 'agreed']])->all()]);
        $this->assertSame('admin', $mine->fresh()->answered_by);
        $this->assertSame([], $heard());

        $order = $this->order();
        $before = app(AdminBoard::class)->stamp();
        $this->say($order, [['other_price', 1100], ['agreed']]);
        $this->assertNotSame($before, app(AdminBoard::class)->stamp());
        $this->assertSame(["supply-{$order->id}", 'جواب من منحلة رقم 1', true], [$heard()[0]['key'], $heard()[0]['title'], $heard()[0]['rings']]);
        $this->assertStringContainsString('عطى سعر تاني، بدو موافقتك', $heard()[0]['text']);
    }

    public function test_page_stamp_moves_with_a_new_order_and_an_approval(): void
    {
        $stamp = fn () => $this->get($this->url('/stamp'))->assertOk()->getContent();
        $empty = $stamp();
        $order = $this->order();
        $this->assertNotSame($empty, $asked = $stamp());
        $this->assertSame($asked, $stamp());
        $this->say($order, [['other_price', 1100], ['agreed']]);
        $priced = $stamp();
        app(AdminSuppliers::class)->accept($order->id);
        $this->assertNotSame($priced, $stamp());
    }

    public function test_sent_link_uses_the_public_address(): void
    {
        config(['store.public_url' => 'https://honey.example']);
        $order = $this->order();
        $public = "https://honey.example/supplier/{$this->supplier->token}";
        $page = $this->actingAs($this->admin)->get("http://127.0.0.1:8000/admin/suppliers?supply={$order->id}")->assertOk();
        $page->assertSee("data-copy=\"{$public}#order-{$order->id}\"", false)->assertSee(rawurlencode("{$public}#order-{$order->id}"), false)->assertDontSee('مو مفتوح عالإنترنت')->assertDontSee('Visit%20Site', false);
        $page->assertSee("href=\"http://127.0.0.1:8000/supplier/{$this->supplier->token}#order-{$order->id}\"", false);
        $this->get("http://127.0.0.1:8000/admin/suppliers/list?supplier={$this->supplier->id}")->assertOk()->assertSee("data-copy=\"{$public}\"", false);

        config(['store.public_url' => 'https://honey.ngrok-free.dev']);
        $this->assertStringContainsString('Visit Site', urldecode(app(AdminSuppliers::class)->order($order->id)['whatsapp']));
        config(['store.public_url' => '']);
        $this->get("http://127.0.0.1:8000/admin/suppliers?supply={$order->id}")->assertOk()->assertSee('مو مفتوح عالإنترنت');
    }

    public function test_whatsapp_works_with_any_phone(): void
    {
        config(['store.public_url' => '']);
        $link = function (?string $phone) {
            $this->supplier->update(['phone' => $phone]);

            return app(AdminSuppliers::class)->supplier($this->supplier->id);
        };
        $this->assertStringStartsWith('https://wa.me/963933111222?', $link('0933 111 222')['whatsapp']);
        $this->assertStringStartsWith('https://wa.me/9647801234567?', $link('+964 780 123 4567')['whatsapp']);
        foreach ([null, '0978787878887'] as $phone) {
            $this->assertStringStartsWith('https://wa.me/?text=', $link($phone)['whatsapp']);
            $this->assertFalse($link($phone)['reachable']);
        }
        $order = $this->order();
        $letter = urldecode(app(AdminSuppliers::class)->order($order->id)['whatsapp']);
        $this->assertStringContainsString("/supplier/{$this->supplier->token}#order-{$order->id}", $letter);
        $this->assertStringContainsString('مرحبا أبو سامر، معك متجر عسل إسراء الملكي.', $letter);
        $this->assertStringContainsString('6 مرطبانات، المرطبان بـ 2,000 ليرة', $letter);
        $this->assertSame(1, app(AdminBoard::class)->counts()['suppliers']);
    }
}
