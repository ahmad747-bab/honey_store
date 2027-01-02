<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * "أطيب طريقة" لكل نوع عسل + زر "اسأل المساعد عنه" + مكان الإنتاج.
 */
class HoneyBestWayTest extends TestCase
{
    public function test_every_honey_type_has_a_best_way_in_both_languages(): void
    {
        $honey = Product::whereHas('category', fn ($q) => $q->where('slug', 'honey'))->get();

        $this->assertCount(17, $honey);
        foreach ($honey as $product) {
            $i = array_search('أطيب طريقة', array_column($product->specs_ar, 'label'), true);
            $this->assertNotFalse($i, $product->slug);
            $this->assertSame('Best way to enjoy', $product->specs_en[$i]['label'] ?? null, $product->slug);
            $this->assertNotEmpty($product->specs_en[$i]['text'], $product->slug);
        }
    }

    public function test_honey_cards_show_best_way_box_and_ask_button(): void
    {
        $html = $this->get('/honey-types')
            ->assertOk()
            ->assertSee('class="honey-bestway"', false)
            ->assertSee('أو مدهوناً على خبز دافئ خارج من الفرن', false)
            ->assertSee('honeyChat.ask(', false)
            ->assertSeeText('🐝 اسأل المساعد عنه')
            ->getContent();

        $this->assertSame(17, substr_count($html, 'class="honey-bestway"'));
        $this->assertStringNotContainsString('<strong>أطيب طريقة:', $html); // ما بتتكرر جوّا قائمة المواصفات
    }

    public function test_every_honey_type_is_from_syria_and_sidr_names_no_place(): void
    {
        foreach (Product::whereHas('category', fn ($q) => $q->where('slug', 'honey'))->get() as $product) {
            $place = collect($product->specs_ar)->firstWhere('label', 'مكان الإنتاج')['text'] ?? null;
            $this->assertSame($product->slug === 'sidr-honey' ? null : 'سورية.', $place, $product->slug);
            $this->assertSame(count($product->specs_ar), count($product->specs_en), $product->slug);
        }
    }

    public function test_the_assistant_knows_the_best_way_to_enjoy_each_honey(): void
    {
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode(['reply' => 'تفضل', 'products' => []])]]]])]);

        $this->postJson('/chatbot/message', ['message' => 'شو أطيب طريقة لآكل عسل الزعتر؟'], ['Accept-Language' => 'ar'])->assertOk();

        Http::assertSent(fn ($request) => str_contains($request['messages'][0]['content'], 'مع الماء الدافئ'));
    }
}
