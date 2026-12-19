<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Services\Chat\ChatAssistant;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * الشات بوت البائع: بطاقات منتجات حقيقية من القاعدة، حجم وكمية مختارين مسبقاً،
 * ملخص السلة وحذف بزر، سياق المحادثة — والذكاء الاصطناعي لا يضيف أو يسعّر شيئاً بنفسه.
 */
class ChatSellerTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions', 'services.llm.model' => 'test-model']);
    }

    private function fakeModel(array|string $reply): void
    {
        $content = is_array($reply) ? json_encode($reply, JSON_UNESCAPED_UNICODE) : $reply;
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => $content]]]])]);
    }

    private function chat(array $payload)
    {
        return $this->postJson('/chatbot/message', $payload, ['Accept-Language' => 'ar'])->assertOk();
    }

    private function blocks($response, string $type): array
    {
        return array_values(array_filter($response->json('blocks'), fn ($b) => $b['type'] === $type));
    }

    public function test_model_products_become_real_cards_with_size_and_qty_preselected(): void
    {
        $this->fakeModel(['reply' => 'تفضل، فيك تضيفه بالزر 👇', 'products' => [['slug' => 'sidr-honey', 'grams' => 500, 'qty' => 2]], 'quick_replies' => []]);

        $response = $this->chat(['message' => 'بدي علبتين سدر نص كيلو']);
        $card = $this->blocks($response, 'products')[0]['items'][0];
        $v500 = $this->variant('HONEY-05-500');

        $this->assertSame('sidr-honey', $card['slug']);
        $this->assertSame(['variantId' => $v500->id, 'qty' => 2], $card['preselect']);
        $this->assertEquals((float) $v500->base_price, collect($card['variants'])->firstWhere('id', $v500->id)['price']);
        $this->assertSame('تفضل، فيك تضيفه بالزر 👇', $response->json('reply'));
    }

    public function test_cards_use_the_visitors_own_prices_and_offers(): void
    {
        $this->fakeModel(['reply' => 'هاد هو', 'products' => [['slug' => 'sidr-honey']]]);
        $v500 = $this->variant('HONEY-05-500');
        $base = (float) $v500->base_price;

        $this->actingAs($this->makeBusiness('merchant', 'approved'));
        $card = $this->blocks($this->chat(['message' => 'السدر']), 'products')[0]['items'][0];
        $variant = collect($card['variants'])->firstWhere('id', $v500->id);
        $this->assertSame('business', $variant['priceSource']);
        $this->assertEquals(round($base * 0.85 / 5) * 5, $variant['price']);

        Offer::create(['product_id' => $v500->product_id, 'discount_type' => 'percent', 'discount_value' => 30, 'starts_at' => now()->subHour(), 'is_active' => true]);
        $card = $this->blocks($this->chat(['message' => 'السدر']), 'products')[0]['items'][0];
        $this->assertSame('offer', collect($card['variants'])->firstWhere('id', $v500->id)['priceSource']);
        $this->assertSame(30, $card['offer']['maxPercent']);
    }

    public function test_several_products_get_add_all_and_quick_replies_become_buttons(): void
    {
        $this->fakeModel(['reply' => 'للسعال بنصحك بهدول (مو نصيحة طبية)', 'products' => [['slug' => 'sidr-honey'], ['slug' => 'thorn-honey'], ['slug' => 'no-such-product']], 'quick_replies' => ['شو الفرق بينهم؟']]);

        $response = $this->chat(['message' => 'شو بتنصحني للسعال؟']);

        $this->assertSame(['sidr-honey', 'thorn-honey'], array_column($this->blocks($response, 'products')[0]['items'], 'slug'));
        $actions = collect($this->blocks($response, 'actions'))->flatMap(fn ($b) => $b['items']);
        $this->assertTrue($actions->contains('type', 'add_all'));
        $this->assertTrue($actions->contains(fn ($a) => $a['type'] === 'ask' && $a['text'] === 'شو الفرق بينهم؟'));
    }

    public function test_plain_text_model_reply_still_works_with_cards_from_the_question(): void
    {
        $this->fakeModel('عسل **السدر** من أقوى الأنواع');

        $response = $this->chat(['message' => 'احكيلي عن عسل السدر']);

        $this->assertSame('عسل السدر من أقوى الأنواع', $response->json('reply'));
        $this->assertSame('sidr-honey', $this->blocks($response, 'products')[0]['items'][0]['slug']);
    }

    public function test_without_ai_the_seller_still_shows_cards(): void
    {
        config(['services.llm.key' => null]);

        $response = $this->chat(['message' => 'بدي عسل السدر كيلو']);

        $card = $this->blocks($response, 'products')[0]['items'][0];
        $this->assertSame('sidr-honey', $card['slug']);
        $this->assertSame($this->variant('HONEY-05-1000')->id, $card['preselect']['variantId']);
    }

    public function test_cart_summary_is_repriced_from_the_database(): void
    {
        Http::fake(); // سؤال السلة لا يحتاج الذكاء الاصطناعي
        $v = $this->variant('HONEY-01-500');

        $response = $this->chat(['message' => 'شو بسلتي؟', 'cart' => [['variantId' => $v->id, 'qty' => 3], ['variantId' => 99999999, 'qty' => 1]]]);

        $cart = $this->blocks($response, 'cart')[0];
        $this->assertCount(1, $cart['lines']);
        $this->assertEquals((float) $v->base_price * 3, $cart['total']);
        $this->assertSame(3, $cart['count']);
        $actions = collect($this->blocks($response, 'actions'))->flatMap(fn ($b) => $b['items'])->pluck('type')->all();
        $this->assertContains('open_cart', $actions);
        $this->assertContains('checkout', $actions);
        Http::assertNothingSent();
    }

    public function test_remove_from_cart_needs_a_button(): void
    {
        Http::fake();
        $sidr = $this->variant('HONEY-05-500');
        $thorn = $this->variant('HONEY-01-500');

        $response = $this->chat(['message' => 'شيل السدر من السلة', 'cart' => [['variantId' => $sidr->id, 'qty' => 1], ['variantId' => $thorn->id, 'qty' => 2]]]);

        $remove = collect($this->blocks($response, 'actions'))->flatMap(fn ($b) => $b['items'])->where('type', 'remove_from_cart')->values();
        $this->assertCount(1, $remove);
        $this->assertSame($sidr->id, $remove[0]['variantId']);

        // سلة فارغة: لا حذف، بل اقتراحات
        $empty = $this->chat(['message' => 'شو بسلتي']);
        $this->assertSame([], $this->blocks($empty, 'cart'));
        Http::assertNothingSent();
    }

    public function test_conversation_history_and_cart_reach_the_model(): void
    {
        $this->fakeModel(['reply' => 'أكيد', 'products' => []]);
        $v = $this->variant('HONEY-01-500');

        $this->chat([
            'message' => 'بدي الحجم الأكبر منه',
            'history' => [['role' => 'user', 'text' => 'احكيلي عن عسل الأشواك'], ['role' => 'bot', 'text' => 'عسل الأشواك مفيد للهضم']],
            'cart'    => [['variantId' => $v->id, 'qty' => 2]],
            'page'    => '/honey-types',
        ]);

        Http::assertSent(function ($request) {
            $messages = $request['messages'];

            return count($messages) === 4
                && $messages[1] === ['role' => 'user', 'content' => 'احكيلي عن عسل الأشواك']
                && $messages[2]['role'] === 'assistant'
                && $messages[3]['content'] === 'بدي الحجم الأكبر منه'
                && str_contains($messages[0]['content'], '2 × عسل الأشواك')
                && str_contains($messages[0]['content'], 'slug: thorn-honey')
                && str_contains($messages[0]['content'], '/honey-types');
        });
    }

    public function test_request_shape_is_validated(): void
    {
        $this->postJson('/chatbot/message', ['message' => 'مرحبا', 'cart' => [['variantId' => 1, 'qty' => 0]]])->assertStatus(422);
        $this->postJson('/chatbot/message', ['message' => 'مرحبا', 'history' => [['role' => 'system', 'text' => 'x']]])->assertStatus(422);
        $this->postJson('/chatbot/message', ['message' => 'مرحبا', 'history' => array_fill(0, 13, ['role' => 'user', 'text' => 'x'])])->assertStatus(422);
    }

    public function test_size_and_quantity_understanding(): void
    {
        $a = app(ChatAssistant::class);

        $this->assertSame([500, 2], [$a->gramsIn('بدي علبتين سدر نص كيلو'), $a->qtyIn('بدي علبتين سدر نص كيلو')]);
        $this->assertSame([null, 4], [$a->gramsIn('بدي اربع علب'), $a->qtyIn('بدي اربع علب')]);
        $this->assertSame([1000, 3], [$a->gramsIn('3 علب كيلو'), $a->qtyIn('3 علب كيلو')]);
        $this->assertSame(250, $a->gramsIn('٢٥٠ غرام'));
        $this->assertNull($a->gramsIn('بدي 300 ليرة'));
        $this->assertSame([500, 2], [$a->gramsIn('two jars of 500g'), $a->qtyIn('two jars of 500g')]);
    }
}
