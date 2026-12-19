<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\Store\Contracts\CatalogService;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * العروض: على المنتج كله أو على حجم واحد، الأفضل فقط مع حسم التاجر (بلا تراكم)،
 * نفس السعر في الصفحة والسلة والطلب الفعلي، وإدارتها من سطر الأوامر.
 */
class OffersTest extends TestCase
{
    use StoreFixtures;

    private function thorn(): Product
    {
        return Product::where('slug', 'thorn-honey')->firstOrFail();
    }

    private function offer(array $attributes = []): Offer
    {
        return Offer::create(array_merge([
            'product_id'     => $this->thorn()->id,
            'discount_type'  => Offer::PERCENT,
            'discount_value' => 20,
            'starts_at'      => now()->subHour(),
            'ends_at'        => now()->addDays(5),
            'is_active'      => true,
        ], $attributes));
    }

    private function expected(string $sku, float $percent): float
    {
        $base = (float) $this->variant($sku)->base_price;

        return ProductVariant::roundPrice($base, $base * (1 - $percent / 100));
    }

    public function test_product_wide_offer_applies_to_every_size_and_shows_badge(): void
    {
        $this->offer(['discount_value' => 20, 'title_ar' => 'عروض الشتاء']);

        foreach (['HONEY-01-30', 'HONEY-01-250', 'HONEY-01-500', 'HONEY-01-1000'] as $sku) {
            $this->assertSame($this->expected($sku, 20), $this->variant($sku)->priceFor(null, 1), $sku);
        }

        $this->get('/honey-types')->assertOk()
            ->assertSee('data-offer-badge', false)
            ->assertSeeText('🔥 عرض 20%')
            ->assertSeeText('🎁 عروض الشتاء · على كل الأحجام · ينتهي خلال 5 أيام')
            ->assertSee('data-offer-price', false)
            ->assertSeeText('عرض · حسم 20%');
    }

    public function test_size_specific_offer_only_touches_that_size(): void
    {
        $this->offer(['product_variant_id' => $this->variant('HONEY-01-500')->id, 'discount_value' => 15, 'ends_at' => null]);

        $this->assertSame($this->expected('HONEY-01-500', 15), $this->variant('HONEY-01-500')->priceFor(null, 1));
        $this->assertSame((float) $this->variant('HONEY-01-250')->base_price, $this->variant('HONEY-01-250')->priceFor(null, 1));

        $thorn = collect(app(CatalogService::class)->productsFor(CatalogService::HONEY))->firstWhere('slug', 'thorn-honey');
        $this->assertSame(['٥٠٠ غرام'], $thorn['offer']['sizesAr']);
        $this->assertFalse($thorn['offer']['allSizes']);
        $this->assertNull($thorn['offer']['daysLeft']);
        $this->assertSame('offer', collect($thorn['variants'])->firstWhere('id', $this->variant('HONEY-01-500')->id)['priceSource']);
        $this->assertSame('base', collect($thorn['variants'])->firstWhere('id', $this->variant('HONEY-01-250')->id)['priceSource']);
    }

    public function test_fixed_price_offer_for_one_size(): void
    {
        $variant = $this->variant('HONEY-01-500');
        $this->offer(['product_variant_id' => $variant->id, 'discount_type' => Offer::PRICE, 'discount_value' => 777]);

        $this->assertSame(775.0, $variant->priceFor(null, 1)); // مقرّب لأقرب 5
    }

    public function test_best_of_offer_and_business_discount_never_stacked(): void
    {
        $sku = 'HONEY-01-500';
        $merchant = $this->makeBusiness('merchant', 'approved');      // 15%
        $pharmacist = $this->makeBusiness('pharmacist', 'approved');  // 10%

        $this->offer(['discount_value' => 12]);

        // التاجر: 15% أفضل من عرض 12% → سعره التجاري فقط
        $this->assertSame($this->expected($sku, 15), $this->variant($sku)->priceFor($merchant, 1));
        $this->assertSame('business', $this->variant($sku)->pricing($merchant)['source']);
        // الصيدلي: عرض 12% أفضل من 10% → العرض فقط (وليس 10% + 12%)
        $this->assertSame($this->expected($sku, 12), $this->variant($sku)->priceFor($pharmacist, 1));
        $this->assertSame('offer', $this->variant($sku)->pricing($pharmacist)['source']);

        // التاجر لا يرى شارة عرض لا يستفيد منه
        $this->actingAs($merchant)->get('/honey-types')->assertOk()
            ->assertDontSee('data-offer-badge', false)
            ->assertSee('data-trade-price', false);
    }

    public function test_expired_upcoming_and_stopped_offers_are_ignored(): void
    {
        $this->offer(['starts_at' => now()->subDays(10), 'ends_at' => now()->subDay()]);
        $this->offer(['starts_at' => now()->addDay(), 'ends_at' => now()->addDays(3)]);
        $this->offer(['is_active' => false]);

        $base = (float) $this->variant('HONEY-01-500')->base_price;
        $this->assertSame($base, $this->variant('HONEY-01-500')->priceFor(null, 1));
        $this->get('/honey-types')->assertOk()->assertDontSee('data-offer-badge', false);
    }

    public function test_end_text_counts_calendar_days_in_store_time(): void
    {
        $tz = 'Asia/Damascus';
        $cases = [
            [now($tz)->endOfDay(), 'ينتهي اليوم'],
            [now($tz)->addDay()->endOfDay(), 'ينتهي غداً'],
            [now($tz)->addDays(2)->endOfDay(), 'ينتهي خلال يومين'],
            [now($tz)->addDays(6)->endOfDay(), 'ينتهي خلال 6 أيام'],
            [now($tz)->addDays(14)->endOfDay(), 'ينتهي خلال 14 يوماً'],
        ];

        foreach ($cases as [$ends, $text]) {
            Offer::query()->delete();
            $this->offer(['ends_at' => $ends->copy()->utc()]);
            $thorn = collect(app(CatalogService::class)->productsFor(CatalogService::HONEY))->firstWhere('slug', 'thorn-honey');
            $this->assertSame($text, $thorn['offer']['endsAr'], $text);
        }
    }

    public function test_order_is_charged_the_offer_price(): void
    {
        $this->offer(['discount_value' => 20]);
        $unit = $this->expected('HONEY-01-500', 20);

        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-01-500' => 3]);

        $this->assertEquals($unit, $order->items()->first()->unit_price);
        $this->assertEquals($unit * 3, $order->total_price);
    }

    public function test_chatbot_catalog_knows_the_offer_price(): void
    {
        $this->offer(['discount_value' => 20, 'ends_at' => now()->addDays(3)]);

        $thorn = collect(app(CatalogService::class)->publicCatalog())->firstWhere('nameAr', 'عسل الأشواك');
        $v500 = collect($thorn['variants'])->firstWhere('grams', 500);

        $this->assertSame($this->expected('HONEY-01-500', 20), $v500['offerPrice']);
        $this->assertNotNull($v500['offerEnds']);
    }

    public function test_terminal_command_adds_lists_and_ends_offers(): void
    {
        $this->artisan('store:offer', ['action' => 'products'])->assertSuccessful();

        $this->artisan('store:offer', ['action' => 'add', 'target' => 'thorn-honey', '--percent' => 20, '--until' => now('Asia/Damascus')->addDays(7)->format('Y-m-d'), '--title' => 'عروض الشتاء'])
            ->assertSuccessful();
        $offer = Offer::latest('id')->firstOrFail();
        $this->assertNull($offer->product_variant_id);
        $this->assertSame(20.0, $offer->discount_value);
        // "حتى" = نهاية ذلك اليوم بتوقيت دمشق
        $this->assertSame('23:59', $offer->ends_at->timezone('Asia/Damascus')->format('H:i'));

        $this->artisan('store:offer', ['action' => 'add', 'target' => 'عسل الأشواك', '--percent' => 10, '--size' => '500'])->assertSuccessful();
        $this->assertSame($this->variant('HONEY-01-500')->id, Offer::latest('id')->first()->product_variant_id);

        $this->artisan('store:offer', ['action' => 'add', 'target' => 'thorn-honey', '--price' => 700, '--size' => 'HONEY-01-500'])->assertSuccessful();

        $this->artisan('store:offer')->assertSuccessful();

        $this->artisan('store:offer', ['action' => 'end', 'target' => $offer->id])->assertSuccessful();
        $this->assertFalse($offer->fresh()->is_active);
    }

    public function test_terminal_command_rejects_bad_input(): void
    {
        $add = fn (array $o) => $this->artisan('store:offer', array_merge(['action' => 'add', 'target' => 'thorn-honey'], $o));

        $add(['--percent' => 95])->assertExitCode(2);
        $add([])->assertExitCode(2);                                         // بلا نوع حسم
        $add(['--percent' => 10, '--price' => 500])->assertExitCode(2);       // الاثنان معاً
        $add(['--price' => 500])->assertExitCode(2);                          // سعر ثابت بلا حجم
        $add(['--price' => 99999, '--size' => '500'])->assertExitCode(2);     // أعلى من الأساسي
        $add(['--percent' => 10, '--size' => '777'])->assertExitCode(2);      // حجم غير موجود
        $add(['--percent' => 10, '--until' => '2020-01-01'])->assertExitCode(2);
        $add(['--percent' => 10, '--until' => 'not-a-date'])->assertExitCode(2);
        $this->artisan('store:offer', ['action' => 'add', 'target' => 'no-such-product', '--percent' => 10])->assertFailed();
        $this->artisan('store:offer', ['action' => 'add', 'target' => 'عسل', '--percent' => 10])->assertFailed(); // أكثر من منتج
        $this->artisan('store:offer', ['action' => 'end', 'target' => 999999])->assertExitCode(2);

        $this->assertSame(0, Offer::count());
    }
}
