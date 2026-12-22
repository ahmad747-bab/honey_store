<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Product;
use App\Models\ProductVariant;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * العرض المخبّى بالخلية: لا يظهر ولا يُحسب سعره إلا لمن كشفه، وبعدها يُحسب في كل الموقع وفي الطلب.
 */
class SecretOfferTest extends TestCase
{
    use StoreFixtures;

    private function secret(array $extra = []): Offer
    {
        return Offer::create(array_merge([
            'product_id'     => Product::where('slug', 'sidr-honey')->firstOrFail()->id,
            'discount_type'  => Offer::PERCENT,
            'discount_value' => 30,
            'title_ar'       => 'هدية سرية للاختبار',
            'starts_at'      => now()->subHour(),
            'ends_at'        => now()->addDays(2),
            'is_active'      => true,
            'is_secret'      => true,
        ], $extra));
    }

    private function secretPrice(): float
    {
        $base = (float) $this->variant('HONEY-05-500')->base_price;

        return ProductVariant::roundPrice($base, $base * .7);
    }

    public function test_before_breaking_the_hive_nothing_leaks_and_the_price_is_normal(): void
    {
        $this->secret();

        $this->get('/offers')->assertOk()
            ->assertSee('data-secret-offer', false)
            ->assertDontSee('data-secret-open', false)
            ->assertDontSee('هدية سرية للاختبار');
        $this->get('/honey-types')->assertOk()->assertDontSee('data-offer-badge', false);
        $this->get('/')->assertOk()->assertDontSee('data-offers-strip', false);

        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 1]);
        $this->assertSame((float) $this->variant('HONEY-05-500')->base_price, (float) $order->total_price);
    }

    public function test_after_breaking_it_the_price_works_everywhere_and_in_the_order(): void
    {
        $this->secret();
        $user = $this->makeCustomer();
        $this->actingAs($user);

        $reveal = $this->postJson('/offers/reveal')->assertOk();
        $this->assertStringContainsString('data-secret-open="sidr-honey"', $reveal->json('html'));
        $this->assertSame('sidr-honey', $reveal->json('product.slug'));

        $this->get('/offers')->assertOk()->assertSee('data-secret-open="sidr-honey"', false)->assertDontSee('data-offer-hero', false);
        $this->get('/honey-types')->assertOk()->assertSee('data-offer-badge', false);

        $order = $this->placeOrder($user, ['HONEY-05-500' => 1]);
        $this->assertSame($this->secretPrice(), (float) $order->total_price);
    }

    public function test_another_visitor_does_not_get_it(): void
    {
        $this->secret();
        $this->postJson('/offers/reveal')->assertOk();
        $this->flushSession();

        $this->get('/honey-types')->assertOk()->assertDontSee('data-offer-badge', false);
    }

    public function test_without_a_running_secret_offer_there_is_no_hive(): void
    {
        $this->secret(['ends_at' => now()->subMinute()]);

        $this->get('/offers')->assertOk()->assertDontSee('data-secret-offer', false);
        $this->postJson('/offers/reveal')->assertNotFound();
    }

    public function test_a_secret_offer_never_lasts_more_than_five_hours(): void
    {
        $offer = $this->secret(['starts_at' => now(), 'ends_at' => now()->addDays(3)]);
        $this->assertEqualsWithDelta(5 * 3600, $offer->starts_at->diffInSeconds($offer->ends_at), 1);

        $open = $this->secret(['starts_at' => now(), 'ends_at' => null]);
        $this->assertNotNull($open->ends_at);

        $regular = $this->secret(['is_secret' => false, 'ends_at' => now()->addDays(3)]);
        $this->assertTrue($regular->ends_at->gt(now()->addDays(2)));
    }

    public function test_the_command_sets_short_secret_offers_and_refuses_long_ones(): void
    {
        $this->artisan('store:offer', ['action' => 'add', 'target' => 'sidr-honey', '--percent' => 35, '--secret' => true, '--hours' => 4])->assertSuccessful();
        $offer = Offer::where('is_secret', true)->sole();
        $this->assertEqualsWithDelta(4 * 3600, $offer->starts_at->diffInSeconds($offer->ends_at), 1);

        $this->artisan('store:offer', ['action' => 'add', 'target' => 'sidr-honey', '--percent' => 35, '--secret' => true, '--hours' => 8])->assertExitCode(2);
        $this->artisan('store:offer', ['action' => 'add', 'target' => 'sidr-honey', '--percent' => 35, '--secret' => true, '--until' => now()->addDays(3)->toDateString()])->assertExitCode(2);
        $this->assertSame(1, Offer::where('is_secret', true)->count());
    }
}
