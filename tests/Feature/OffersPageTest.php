<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Product;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * صفحة العروض: الأعلى خصماً بالواجهة، عدّاد حقيقي، شريط الرئيسية، والحالة الفاضية.
 */
class OffersPageTest extends TestCase
{
    use StoreFixtures;

    private function offer(string $slug, float $percent, array $extra = []): Offer
    {
        return Offer::create(array_merge([
            'product_id'     => Product::where('slug', $slug)->firstOrFail()->id,
            'discount_type'  => Offer::PERCENT,
            'discount_value' => $percent,
            'starts_at'      => now()->subHour(),
            'ends_at'        => now()->addDays(3),
            'is_active'      => true,
        ], $extra));
    }

    public function test_without_offers_the_page_is_friendly_and_home_has_no_strip(): void
    {
        $this->get('/offers')->assertOk()->assertSee('data-offers-empty', false)->assertDontSee('data-offer-hero', false);
        $this->get('/')->assertOk()->assertDontSee('data-offers-strip', false);
    }

    public function test_the_biggest_discount_is_the_hero_with_a_real_countdown(): void
    {
        $this->offer('thorn-honey', 10);
        $top = $this->offer('sidr-honey', 25, ['title_ar' => 'عرض الشتاء']);

        $this->get('/offers')->assertOk()
            ->assertSee('data-offer-hero="sidr-honey"', false)
            ->assertSee('data-offer-countdown="' . $top->fresh()->ends_at->toIso8601String() . '"', false)
            ->assertSee('data-offer-card="thorn-honey"', false)
            ->assertSeeText('عرض الشتاء');
        $this->get('/')->assertOk()->assertSee('data-offers-strip', false)->assertSeeText('خصم 25%');
    }

    public function test_only_sizes_with_the_offer_are_listed_and_an_open_offer_has_no_countdown(): void
    {
        $on = $this->variant('HONEY-01-500');
        $off = $this->variant('HONEY-01-250');
        $this->offer('thorn-honey', 15, ['product_variant_id' => $on->id, 'ends_at' => null]);

        $this->get('/offers')->assertOk()
            ->assertSee('data-offer-add="' . $on->id . '"', false)
            ->assertDontSee('data-offer-add="' . $off->id . '"', false)
            ->assertDontSee('data-offer-countdown=', false);
    }

    public function test_finished_and_upcoming_offers_do_not_show(): void
    {
        $this->offer('thorn-honey', 20, ['ends_at' => now()->subMinute()]);
        $this->offer('sidr-honey', 20, ['starts_at' => now()->addDay()]);

        $this->get('/offers')->assertOk()->assertSee('data-offers-empty', false);
    }

    public function test_offers_are_split_into_season_last_chance_and_ongoing(): void
    {
        $season = ['title_ar' => 'عروض آخر السنة', 'title_en' => 'Year-end offers'];
        $this->offer('sidr-honey', 20, $season);
        $this->offer('thorn-honey', 15, $season);
        $this->offer('mountain-honey', 30, ['ends_at' => now()->addHours(20)]);
        $this->offer('black-seed-honey', 10, ['ends_at' => null]);

        $view = $this->get('/offers')->assertOk()->assertSee('data-offer-jumps', false)->assertSeeText('عروض آخر السنة')
            ->assertSee('data-offer-section="last-chance"', false)->assertSee('data-offer-section="ongoing"', false);
        $slugs = fn (string $key) => $view->viewData($key)->pluck('slug')->all();
        $this->assertSame(['sidr-honey', 'thorn-honey'], $slugs('season'));
        $this->assertSame(['mountain-honey'], $slugs('ending'));
        $this->assertSame(['black-seed-honey'], $slugs('ongoing'));
    }

    public function test_offer_links_open_the_card_of_that_product(): void
    {
        $this->offer('thorn-honey', 20);
        $this->offer('bee-bread', 10);

        $this->get('/offers')->assertOk()
            ->assertSee('href="' . url('/honey-types') . '#product-thorn-honey"', false)
            ->assertSee('href="' . url('/bee-products') . '#product-bee-bread"', false);
        $this->get('/honey-types')->assertOk()->assertSee('id="product-thorn-honey"', false);
        $this->get('/bee-products')->assertOk()->assertSee('id="product-bee-bread"', false);
    }

    public function test_without_a_title_the_biggest_discount_is_featured_and_empty_sections_are_hidden(): void
    {
        $this->offer('thorn-honey', 20);

        $this->get('/offers')->assertOk()
            ->assertSee('data-offer-hero="thorn-honey"', false)->assertSeeText('عرض مميّز')
            ->assertDontSee('data-offer-section=', false)->assertDontSee('data-offer-jumps', false);
    }

    public function test_the_store_pages_have_a_bar_that_opens_the_offers_on_phones(): void
    {
        foreach (['/', '/honey-types', '/bee-products'] as $page) {
            $this->get($page)->assertOk()->assertDontSee('data-offer-bar', false);
        }

        $this->offer('thorn-honey', 10);
        $this->offer('bee-bread', 25, ['ends_at' => null]);

        // أعلى خصم من القسمين، لأن الشريط يوصل لكل العروض
        foreach (['/', '/honey-types', '/bee-products'] as $page) {
            $this->get($page)->assertOk()
                ->assertSee('<a href="' . route('offers') . '" class="offer-bar" data-offer-bar', false)
                ->assertSeeText('عروض لفترة محدودة، خصم حتى 25%');
        }
        $this->get('/honey-types')->assertSee('<a href="' . route('offers') . '" class="offer-line" data-offer-line', false);
        $this->get('/offers')->assertOk()->assertDontSee('data-offer-bar', false);

        Offer::query()->update(['ends_at' => null]);
        $this->get('/honey-types')->assertOk()->assertSeeText('عروض مستمرة، خصم حتى 25%');
    }

    public function test_every_page_asks_the_browser_to_keep_its_light_colours(): void
    {
        foreach (['/', '/honey-types', '/offers', '/about', '/access', '/assistant', '/no-such-page'] as $page) {
            $this->get($page)->assertSee('<meta name="color-scheme" content="only light">', false);
        }
    }

    public function test_the_assistant_links_to_the_offers_page(): void
    {
        $this->offer('thorn-honey', 20);

        $actions = collect($this->postJson('/chatbot/message', ['message' => 'شو العروض الحالية؟'], ['Accept-Language' => 'ar'])->assertOk()->json('blocks'))
            ->where('type', 'actions')->flatMap(fn ($b) => $b['items']);
        $this->assertTrue($actions->contains('url', route('offers')));
    }
}
