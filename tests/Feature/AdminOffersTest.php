<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminOffers;
use Illuminate\Support\Carbon;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: العروض بأنواعها الأربعة، حاسبة الربح، والإيقاف والتمديد */
class AdminOffersTest extends TestCase
{
    use StoreFixtures;

    private User $admin;
    private ProductVariant $a;
    private ProductVariant $b;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-25 10:00:00'));   // 13:00 بدمشق
        Offer::query()->delete();
        $this->admin = $this->makeAdmin();
        [$this->a, $this->b] = [$this->variant('HONEY-05-1000'), $this->variant('HONEY-01-1000')];
        ProductVariant::whereIn('product_id', [$this->a->product_id, $this->b->product_id])->update(['base_price' => 1000, 'cost_price' => 700, 'stock_quantity' => 20, 'is_active' => true]);
    }

    private function input(array $change = []): array
    {
        return $change + ['kind' => 'timed', 'product' => $this->a->product_id, 'type' => 'percent', 'value' => 20, 'length' => '7'];
    }

    private function publish(array $change = [])
    {
        return $this->actingAs($this->admin)->from('/admin/offers/new')->post('/admin/offers/new', $this->input($change));
    }

    private function preview(array $change = []): array
    {
        return app(AdminOffers::class)->preview($this->input($change));
    }

    public function test_admin_only(): void
    {
        $offer = Offer::create(['product_id' => $this->a->product_id, 'discount_type' => 'percent', 'discount_value' => 10, 'starts_at' => now(), 'is_active' => true]);
        $this->actingAs($this->makeCustomer());
        foreach (['', '/new', '/preview'] as $url) {
            $this->get("/admin/offers{$url}")->assertForbidden();
        }
        foreach (['/new', "/{$offer->id}/stop", "/{$offer->id}/restart", "/{$offer->id}/until"] as $url) {
            $this->post("/admin/offers{$url}", $this->input())->assertForbidden();
        }
        $this->assertTrue($offer->fresh()->is_active);
        $this->assertSame(1, Offer::count());
    }

    public function test_timed_offer_reaches_the_store(): void
    {
        $this->publish()->assertSessionHas('done');
        $offer = Offer::firstOrFail();
        $this->assertSame(['timed', '2027-01-01 20:59:59'], [$offer->kind(), $offer->ends_at->format('Y-m-d H:i:s')], 'أسبوع، لآخر اليوم بتوقيت دمشق');
        $this->assertSame(800.0, $this->a->fresh()->priceFor(null, 1));
        $this->get("/admin/offers?offer={$offer->id}")->assertOk()->assertSee('باقي')->assertSee('أوقف العرض');
    }

    public function test_calculator_matches_the_store_price_and_finds_the_safe_limit(): void
    {
        $plan = $this->preview(['value' => 12.5]);
        $row = collect($plan['rows'])->first();
        $this->assertSame([1000.0, 875.0, 300.0, 175.0], [$row['base'], $row['price'], $row['before'], $row['after']]);
        $this->assertSame([30, 0, 1.7], [$plan['max'], $plan['loss'], $plan['times']]);

        // حجم كلفته أعلى يحدّد السقف لكل المنتج
        $this->a->update(['cost_price' => 850]);
        $this->assertSame(15, $this->preview()['max']);
        $this->assertSame(1, $this->preview(['value' => 20])['loss']);
        $this->assertSame(0, $this->preview(['value' => 15])['loss']);
        $this->a->update(['cost_price' => null]);
        $this->assertTrue($this->preview()['guess']);
        $this->actingAs($this->admin)->get('/admin/offers/preview?' . http_build_query($this->input(['value' => 12.5])))->assertOk()->assertSee('875')->assertSee('أعلى حسم بلا خسارة');
        $this->get('/admin/offers/preview?kind=timed')->assertOk()->assertSee('اختار المنتج.');
        $this->assertSame(0, Offer::count(), 'الحاسبة لا تحفظ شيئاً');
    }

    public function test_a_losing_offer_needs_clear_consent(): void
    {
        $this->publish(['value' => 40])->assertSessionHasErrors('offer');
        $this->assertSame(0, Offer::count());
        $this->publish(['value' => 40, 'accept_loss' => 1])->assertSessionHas('done');
        $this->assertSame(1, Offer::count());
    }

    public function test_season_covers_many_products_and_stops_together(): void
    {
        $season = ['kind' => 'season', 'title' => 'عروض الشتاء', 'title_en' => 'Winter', 'products' => [$this->a->product_id, $this->b->product_id], 'length' => 'date', 'until' => '2026-12-31'];
        $this->publish(['products' => []] + $season)->assertSessionHasErrors('offer');
        $this->publish(['title' => ''] + $season)->assertSessionHasErrors('offer');
        $this->publish($season)->assertSessionHas('done');
        $this->assertSame([2, 'season'], [Offer::count(), Offer::first()->kind()]);
        $this->assertSame('2026-12-31 20:59:59', Offer::first()->ends_at->format('Y-m-d H:i:s'));

        $this->publish($season)->assertSessionHasErrors('offer');                                          // نفس المنتجات مرتين
        $this->publish(['title' => 'موسم تاني'] + $season)->assertSessionHasErrors('offer');               // موسمان معاً
        $this->publish(['title' => 'عروض الربيع', 'from' => '2027-03-01', 'until' => '2027-03-10'] + $season)->assertSessionHas('done');   // بعد الأول: مسموح
        $this->assertSame(['running' => 2, 'coming' => 2, 'done' => 0], app(AdminOffers::class)->counts());

        $first = Offer::where('title_ar', 'عروض الشتاء')->first();
        $this->get("/admin/offers?offer={$first->id}")->assertSee('أوقف الموسم كله');
        $this->post("/admin/offers/{$first->id}/stop", ['season' => 1])->assertSessionHas('done');
        $this->assertSame(['running' => 0, 'coming' => 2, 'done' => 2], app(AdminOffers::class)->counts());
    }

    public function test_royal_offer_is_secret_short_and_single(): void
    {
        $royal = ['kind' => 'royal', 'value' => 25, 'hours' => 5];
        $this->publish(['hours' => 9] + $royal)->assertSessionHasErrors('hours');
        $this->publish($royal)->assertSessionHas('done');
        $offer = Offer::firstOrFail();
        $this->assertSame([true, 5.0], [$offer->is_secret, $offer->starts_at->diffInHours($offer->ends_at)]);
        $this->assertSame(1000.0, $this->a->fresh()->priceFor(null, 1), 'مخبّى إلى أن يُكشف');
        $this->publish(['product' => $this->b->product_id] + $royal)->assertSessionHasErrors('offer');
        $this->post("/admin/offers/{$offer->id}/until", ['until' => '2027-01-30'])->assertSessionHasErrors('offer');
    }

    public function test_royal_offer_that_nobody_would_see_is_refused(): void
    {
        $royal = ['kind' => 'royal', 'value' => 20, 'hours' => 4];
        $this->publish(['value' => 25]);
        $this->publish($royal)->assertSessionHasErrors('offer');
        $this->publish(['value' => 30] + $royal)->assertSessionHas('done');
        Offer::query()->delete();
        ProductVariant::where('product_id', $this->a->product_id)->update(['stock_quantity' => 0]);
        $this->publish($royal)->assertSessionHasErrors('offer');
    }

    public function test_permanent_offer_and_new_price_for_one_size(): void
    {
        $this->publish(['kind' => 'permanent', 'type' => 'price', 'value' => 900])->assertSessionHasErrors('offer');       // بلا حجم
        $this->publish(['kind' => 'permanent', 'size' => $this->a->id, 'type' => 'price', 'value' => 1000])->assertSessionHasErrors('offer');
        $this->publish(['kind' => 'permanent', 'size' => $this->b->id])->assertSessionHasErrors('offer');                  // حجم من منتج آخر
        $this->publish(['kind' => 'permanent', 'size' => $this->a->id, 'type' => 'price', 'value' => 900])->assertSessionHas('done');
        $offer = Offer::firstOrFail();
        $this->assertSame(['permanent', null], [$offer->kind(), $offer->ends_at]);
        $this->assertSame([900.0, 1000.0], [$this->a->fresh()->priceFor(null, 1), $this->variant('HONEY-05-500')->priceFor(null, 1)]);
    }

    public function test_stop_restart_and_new_end(): void
    {
        $this->publish();
        $offer = Offer::firstOrFail();
        $this->post("/admin/offers/{$offer->id}/until", ['until' => '2026-12-20'])->assertSessionHasErrors('offer');
        $this->post("/admin/offers/{$offer->id}/until", ['until' => '2026-12-28'])->assertSessionHas('done');
        $this->assertSame('2026-12-28', $offer->fresh()->ends_at->format('Y-m-d'));
        $this->post("/admin/offers/{$offer->id}/stop")->assertSessionHas('done');
        $this->assertSame(1000.0, $this->a->fresh()->priceFor(null, 1));
        $this->get("/admin/offers?status=done&offer={$offer->id}")->assertSee('رجّعه يشتغل');
        $this->post("/admin/offers/{$offer->id}/restart")->assertSessionHas('done');
        $this->assertSame(800.0, $this->a->fresh()->priceFor(null, 1));
        $this->travel(10)->days();
        $this->post("/admin/offers/{$offer->id}/restart")->assertSessionHasErrors('offer');
        $this->get("/admin/offers/new?like={$offer->id}")->assertOk()->assertViewHas('start', fn ($s) => $s['product'] === $this->a->product_id && $s['value'] === 20.0);
    }

    public function test_sales_and_profit_are_counted_for_the_offer(): void
    {
        $this->publish();
        $offer = Offer::firstOrFail();
        $this->placeOrder($this->makeCustomer(), ['HONEY-05-1000' => 2, 'HONEY-01-1000' => 1]);
        $gone = $this->placeOrder($this->makeCustomer(), ['HONEY-05-1000' => 1]);
        $gone->update(['order_status' => 'cancelled']);
        $this->assertSame([$offer->id, null], OrderItem::where('order_id', '<>', $gone->id)->orderBy('unit_price')->pluck('offer_id')->all());
        $this->assertSame(['count' => 2, 'sales' => 1600.0, 'profit' => 200.0], app(AdminOffers::class)->find($offer->id)['result']);
    }

    public function test_last_chance_mark_and_live_stamp(): void
    {
        $board = app(AdminBoard::class);
        $first = $board->stamp();
        $this->publish(['length' => '3']);
        $this->assertNotSame($first, $second = $board->stamp());
        $list = fn () => app(AdminOffers::class)->page('running')->items()[0];
        $this->assertFalse($list()['last']);
        $this->travel(2)->days();
        $this->assertTrue($list()['last']);
        $this->travel(2)->days();
        $this->assertNotSame($second, $board->stamp(), 'انتهاء العرض يحدّث الصفحة المفتوحة');
    }

    public function test_product_page_links_to_a_ready_form(): void
    {
        $this->actingAs($this->admin)->get("/admin/products?product={$this->a->product_id}")->assertSee("/admin/offers/new?product={$this->a->product_id}");
        $this->get("/admin/offers/new?product={$this->a->product_id}")->assertOk()->assertViewHas('start', fn ($s) => $s['product'] === $this->a->product_id);
    }
}
