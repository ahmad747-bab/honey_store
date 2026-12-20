<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\Product;
use App\Services\Chat\ChatAssistant;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * المساعد، المرحلة 3: العروض، المقارنة، "شو بيمشي معه؟"، واتساب بملخص، والميزانية والحاجات.
 */
class ChatSmartTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions', 'services.whatsapp.phone' => '963900000000']);
    }

    private function chat(string $message, array $extra = [])
    {
        return $this->postJson('/chatbot/message', ['message' => $message] + $extra, ['Accept-Language' => 'ar'])->assertOk();
    }

    private function block($response, string $type): ?array
    {
        return collect($response->json('blocks'))->firstWhere('type', $type);
    }

    private function actions($response)
    {
        return collect($response->json('blocks'))->where('type', 'actions')->flatMap(fn ($b) => $b['items'])->values();
    }

    private function offerOn(string $slug, float $percent): Offer
    {
        return Offer::create(['product_id' => Product::where('slug', $slug)->value('id'), 'discount_type' => 'percent', 'discount_value' => $percent,
            'starts_at' => now()->subHour(), 'ends_at' => now()->addDays(4), 'is_active' => true]);
    }

    public function test_offers_question_lists_products_on_offer_without_ai(): void
    {
        Http::fake();
        $this->offerOn('thorn-honey', 20);
        $this->offerOn('sidr-honey', 10);

        $response = $this->chat('شو العروض؟');

        $this->assertSame(['thorn-honey', 'sidr-honey'], array_column($this->block($response, 'products')['items'], 'slug'));
        $this->assertStringContainsString('حسم 20%', $response->json('reply'));
        $this->assertStringContainsString('عنا عرضين', $response->json('reply'));
        $this->assertTrue($this->actions($response)->contains('type', 'add_all'));
        Http::assertNothingSent();
    }

    public function test_offer_question_about_one_product_and_no_offers(): void
    {
        Http::fake();
        $this->offerOn('thorn-honey', 20);

        $this->assertStringContainsString('عليه عرض', $this->chat('عسل الأشواك عليه عرض؟')->json('reply'));
        $this->assertStringContainsString('ما عليه عرض', $this->chat('عسل السدر عليه خصم؟')->json('reply'));

        Offer::query()->delete();
        $none = $this->chat('في تخفيضات؟');
        $this->assertNull($this->block($none, 'products'));
        $this->assertStringContainsString('ما في عروض', $none->json('reply'));
    }

    public function test_show_me_is_not_mistaken_for_offers(): void
    {
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode(['reply' => 'تفضل', 'products' => [['slug' => 'sidr-honey']]])]]]])]);

        $response = $this->chat('اعرضلي عسل السدر');

        $this->assertSame('تفضل', $response->json('reply'));   // ذهب للذكاء الاصطناعي، لا لنية العروض
        Http::assertSentCount(1);
    }

    public function test_business_customer_is_told_their_price_beats_the_offers(): void
    {
        Http::fake();
        $this->offerOn('thorn-honey', 8);   // أقل من حسم التاجر 15%
        $this->actingAs($this->makeBusiness('merchant', 'approved'));

        $this->assertStringContainsString('سعرك التجاري أفضل', $this->chat('شو العروض؟')->json('reply'));
    }

    public function test_comparison_table_prefers_fully_named_products(): void
    {
        Http::fake();

        $response = $this->chat('شو الفرق بين السدر والجبلي؟');

        $compare = $this->block($response, 'compare');
        $this->assertEqualsCanonicalizing(['sidr-honey', 'mountain-honey'], array_column($compare['items'], 'slug'));   // بدون الجبلي الجردي
        $keys = array_column($compare['items'][0]['rows'], 'key');
        $this->assertContains('price', $keys);
        $this->assertContains('benefits', $keys);
        $this->assertCount(2, $this->block($response, 'products')['items']);
        Http::assertNothingSent();
    }

    public function test_pairing_suggests_the_other_category(): void
    {
        Http::fake();

        $honey = $this->block($this->chat('شو بيمشي مع عسل السدر؟'), 'products')['items'];
        $this->assertNotEmpty($honey);
        $this->assertTrue(collect($honey)->every(fn ($p) => $p['category'] === 'hive-products'));

        $hive = $this->block($this->chat('شو بيمشي مع خلطة تنفسية؟'), 'products')['items'];
        $this->assertTrue(collect($hive)->every(fn ($p) => $p['category'] === 'honey'));
    }

    public function test_whatsapp_handoff_carries_a_summary_of_the_chat_and_cart(): void
    {
        Http::fake();
        $user = $this->makeCustomer(['first_name' => 'سامر', 'last_name' => 'التجربة']);
        $this->actingAs($user);
        $v = $this->variant('HONEY-01-500');

        $link = $this->actions($this->chat('بدي احكي مع حدا', [
            'history' => [['role' => 'user', 'text' => 'شو أنسب عسل للسعال؟'], ['role' => 'bot', 'text' => 'عسل الكينا']],
            'cart'    => [['variantId' => $v->id, 'qty' => 2]],
        ]))->firstWhere('type', 'link');

        $this->assertStringStartsWith('https://wa.me/963900000000?text=', $link['url']);
        $text = rawurldecode(substr($link['url'], strpos($link['url'], '=') + 1));
        $this->assertStringContainsString('سامر التجربة', $text);
        $this->assertStringContainsString('شو أنسب عسل للسعال؟', $text);
        $this->assertStringContainsString('2 × عسل الأشواك', $text);
    }

    public function test_budget_is_enforced_on_suggested_cards(): void
    {
        $sidr = $this->variant('HONEY-05-1000');   // الكيلو أغلى من الميزانية
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode([
            'reply' => 'هدول ضمن ميزانيتك', 'products' => [['slug' => 'sidr-honey', 'grams' => 1000], ['slug' => 'thorn-honey']],
        ])]]]])]);
        $budget = (int) $this->variant('HONEY-05-500')->base_price;   // يكفي نص كيلو سدر

        $response = $this->chat('اقترحلي هدية عسل بحدود ' . number_format($budget) . ' ليرة');

        foreach ($this->block($response, 'products')['items'] as $card) {
            $chosen = collect($card['variants'])->firstWhere('id', $card['preselect']['variantId']);
            $this->assertLessThanOrEqual($budget, $chosen['price'] * $card['preselect']['qty'], $card['slug']);
        }
        $this->assertNotSame($sidr->id, collect($this->block($response, 'products')['items'])->firstWhere('slug', 'sidr-honey')['preselect']['variantId']);

        Http::assertSent(fn ($request) => str_contains($request['messages'][0]['content'], 'ميزانية الزبون: ' . $budget));
    }

    public function test_needs_hint_points_the_model_to_matching_benefits(): void
    {
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode(['reply' => 'تفضل', 'products' => []])]]]])]);

        $this->chat('بدي شي للسعال والصدر');

        Http::assertSent(fn ($request) => str_contains($request['messages'][0]['content'], 'منتجات تذكر فوائدها المكتوبة حاجة الزبون'));
    }

    public function test_budget_parsing(): void
    {
        $a = app(ChatAssistant::class);

        $this->assertSame(10000, $a->budgetIn('اقترحلي هدية بحدود 10,000 ليرة'));
        $this->assertSame(5000, $a->budgetIn('ميزانيتي ٥ آلاف'));
        $this->assertSame(3000, $a->budgetIn('بدي شي تحت 3000'));
        $this->assertSame(2500, $a->budgetIn('budget 2500'));
        $this->assertNull($a->budgetIn('بدي علبتين سدر نص كيلو'));
        $this->assertNull($a->budgetIn('بحدود 2'));
    }
}
