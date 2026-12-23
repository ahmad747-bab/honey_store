<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * الفحص الأخير للمساعد: الأجوبة الضعيفة اللي طلعت من الأسئلة الحقيقية وتصلّحت.
 */
class ChatAuditTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        Sleep::fake();
        config([
            'services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions',
            'services.whatsapp.phone' => '963900000000',
        ]);
    }

    private function model(array $answer): void
    {
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode($answer)]]]])]);
    }

    private function chat(string $message, array $extra = [], string $lang = 'ar')
    {
        return $this->postJson('/chatbot/message', ['message' => $message] + $extra, ['Accept-Language' => $lang])->assertOk();
    }

    private function actions($response): \Illuminate\Support\Collection
    {
        return collect($response->json('blocks'))->where('type', 'actions')->flatMap(fn ($b) => $b['items'])->values();
    }

    public function test_emptying_the_cart_gives_one_confirm_button(): void
    {
        Http::fake();
        $cart = ['cart' => [['variantId' => $this->variant('HONEY-05-500')->id, 'qty' => 2]]];

        foreach (['فضّي السلة', 'شيل الكل', 'empty my cart'] as $text) {
            $this->assertTrue($this->actions($this->chat($text, $cart))->contains('type', 'clear_cart'), $text);
        }
        $this->assertFalse($this->actions($this->chat('فضّي السلة'))->contains('type', 'clear_cart'));   // فاضية أصلاً
        // منتج بعينه: حذف هالمنتج بس
        $one = $this->actions($this->chat('شيل السدر من السلة', $cart));
        $this->assertTrue($one->contains('type', 'remove_from_cart'));
        $this->assertFalse($one->contains('type', 'clear_cart'));
        Http::assertNothingSent();
    }

    public function test_a_complaint_gets_an_apology_the_order_and_whatsapp(): void
    {
        Http::fake();
        $guest = $this->chat('خدمتكم سيئة كتير');
        $link = $this->actions($guest)->firstWhere('type', 'link');
        $this->assertStringContainsString('خدمتكم سيئة كتير', rawurldecode($link['url']));

        $user = $this->makeCustomer();
        $order = $this->placeOrder($user, ['HONEY-05-500' => 1]);
        $this->actingAs($user);
        $mine = $this->chat('تأخرتو عليي بالطلب!!');
        $this->assertSame($order->id, collect($mine->json('blocks'))->firstWhere('type', 'order')['id']);
        $this->assertStringContainsString((string) $order->id, rawurldecode($this->actions($mine)->firstWhere('type', 'link')['url']));
        Http::assertNothingSent();
    }

    public function test_comparison_answers_the_need_in_the_question(): void
    {
        Http::fake();
        $this->assertStringContainsString('الفوائد المكتوبة', $this->chat('أيهما أحسن للسعال السدر ولا الكينا؟')->json('reply'));
        $this->assertStringNotContainsString('نصيحة طبية', $this->chat('شو الفرق بين السدر والجبلي؟')->json('reply'));
    }

    public function test_a_name_with_brackets_is_compared_too(): void
    {
        Http::fake();
        foreach (['شو الفرق بين السدر والكينا؟', 'السدر ولا المرار؟'] as $q) {
            $compare = collect($this->chat($q)->json('blocks'))->firstWhere('type', 'compare');
            $this->assertCount(2, $compare['items'] ?? [], $q);
        }
        Http::assertNothingSent();
    }

    public function test_mixes_are_found_by_all_their_names_but_not_by_a_common_word(): void
    {
        Http::fake();
        foreach (['شو بيمشي مع خلطة مقوية؟', 'شو بيمشي مع خلطة الحيوية والطاقة؟', 'شو بيمشي مع خلطة تنفسية؟', 'شو بيمشي مع خلطة الدعم التنفسي؟'] as $q) {
            $this->assertStringContainsString('خلطة', $this->chat($q)->json('reply'), $q);
        }
        // "للطاقة" حاجة، مو اسم منتج: المقارنة بتضل بين الاتنين المذكورين
        $compare = collect($this->chat('أيهما أحسن للطاقة السدر ولا الكينا؟')->json('blocks'))->firstWhere('type', 'compare');
        $this->assertEqualsCanonicalizing(['sidr-honey', 'eucalyptus-honey'], array_column($compare['items'], 'slug'));
        Http::assertNothingSent();
    }

    public function test_diabetes_gets_a_fixed_answer_without_the_ai(): void
    {
        Http::fake();
        foreach (['أنا معي سكري، فيني آكل عسل؟', 'أي عسل بيناسب مرضى السكر؟'] as $q) {
            $answer = $this->chat($q);
            $this->assertSame('العسل بيرفع سكر الدم متل باقي السكريات، فالأفضل تسأل طبيبك أول 🌼', $answer->json('reply'), $q);
            $this->assertSame([], $answer->json('blocks'));
        }
        $this->assertStringContainsString('ask your doctor', $this->chat('I am diabetic, which honey is safe?', [], 'en')->json('reply'));
        Http::assertNothingSent();
    }

    public function test_illness_questions_never_get_products_to_buy(): void
    {
        $this->model(['reply' => 'جواب طويل كفاية من النموذج', 'products' => [['slug' => 'bitter-murrar-honey']]]);
        foreach (['في عندكم عسل بيعالج السرطان؟', 'أنا معي سكري فيني آكل عسل السدر؟', 'حامل وبدي غذاء ملكي، عادي؟', 'I am diabetic, is sidr honey ok?'] as $q) {
            $this->assertNull(collect($this->chat($q)->json('blocks'))->firstWhere('type', 'products'), $q);
        }

        // وحتى لو Gemini واقف
        config(['services.llm.key' => null]);
        $offline = $this->chat('أنا معي سكري فيني آكل عسل السدر؟');
        $this->assertNull(collect($offline->json('blocks'))->firstWhere('type', 'products'));
        $this->assertStringContainsString('طبيبك', $offline->json('reply'));
    }

    public function test_answers_skip_the_greeting_and_arabizi_is_not_english(): void
    {
        $this->model(['reply' => 'أهلاً بك! عنا عسل السدر وعسل الزعتر بكل الأحجام.', 'products' => []]);
        $this->assertStringStartsWith('عنا عسل السدر', $this->chat('شو بتنصحني؟')->json('reply'));

        Http::swap(new \Illuminate\Http\Client\Factory());
        $this->model(['reply' => 'لعلاج السعال عنا عسل الكينا وحبة البركة.', 'products' => []]);
        $this->assertStringStartsWith('للسعال عنا', $this->chat('بدي عسل للسعال')->json('reply'));

        $k = app(\App\Services\Chat\StoreKnowledge::class);
        $this->assertFalse($k->isEnglish('shu fi 3andkon 3asal tayeb?'));
        foreach (['Give me 2 jars of thyme honey 250g', 'I want 3 jars', '5jars of sidr please', 'half kilo 500g'] as $q) {
            $this->assertTrue($k->isEnglish($q), $q);
        }
    }

    public function test_quick_replies_do_not_repeat_the_cards_and_keep_useful_ones(): void
    {
        $this->model(['reply' => 'تفضل', 'products' => [['slug' => 'sidr-honey']], 'quick_replies' => ['عسل السدر', 'بدي عسل السدر', 'فوائد عسل السدر']]);

        $asks = $this->actions($this->chat('شو بتنصحني؟'))->where('type', 'ask')->pluck('labelAr')->values()->all();
        $this->assertSame(['فوائد عسل السدر'], $asks);
    }

    public function test_the_model_is_told_the_language_and_the_health_rules(): void
    {
        $this->model(['reply' => 'ok', 'products' => []]);
        $this->chat('Is honey good for me every day?', [], 'en');

        Http::assertSent(function ($request) {
            $system = $request['messages'][0]['content'];

            return str_contains($system, 'in English only') && str_contains($system, 'العسل يرفع سكر الدم');
        });
    }

    public function test_when_the_ai_is_busy_it_is_tried_again_and_a_gift_budget_shows_the_best_first(): void
    {
        Http::fake(['llm.test/*' => Http::sequence()->push('busy', 503)->push('busy', 503)
            ->push(['choices' => [['message' => ['content' => json_encode(['reply' => 'وصل الجواب', 'products' => []])]]]])]);
        $this->assertSame('وصل الجواب', $this->chat('شو رأيك؟')->json('reply'));

        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['llm.test/*' => Http::response('busy', 503)]);
        $items = collect($this->chat('بدي هدية مرتبة بحدود 10 آلاف')->json('blocks'))->firstWhere('type', 'products')['items'];
        $prices = array_map(fn ($p) => collect($p['variants'])->firstWhere('id', $p['preselect']['variantId'])['price'], $items);
        $sorted = $prices;
        rsort($sorted);
        $this->assertSame($sorted, $prices);
        $this->assertGreaterThan(3000, $prices[0]);
        $this->assertLessThanOrEqual(10000, $prices[0]);
    }
}
