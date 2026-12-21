<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * المرحلة الخامسة: الرد الاحتياطي (إذا وقف الذكاء الاصطناعي) قصير وبلغة الزبون مع بطاقات وأزرار،
 * الترحيب الشخصي، وحد رسائل مريح للتصوير.
 */
class ChatFallbackGreetingTest extends TestCase
{
    use StoreFixtures;

    private function chat(string $message, string $lang = 'ar')
    {
        return $this->postJson('/chatbot/message', ['message' => $message], ['Accept-Language' => $lang])->assertOk();
    }

    private function actions($response): \Illuminate\Support\Collection
    {
        return collect($response->json('blocks'))->where('type', 'actions')->flatMap(fn ($b) => $b['items'])->values();
    }

    private function cards($response): array
    {
        return collect($response->json('blocks'))->firstWhere('type', 'products')['items'] ?? [];
    }

    public function test_when_the_ai_is_down_product_questions_get_short_answers_from_the_data(): void
    {
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
        Http::fake(['llm.test/*' => Http::response('down', 503)]);

        $best = $this->chat('شو أطيب طريقة لآكل عسل الزعتر؟');
        $this->assertStringContainsString('فوق اللبن الكثيف مع الجوز', $best->json('reply'));
        $this->assertSame('thyme-honey', $this->cards($best)[0]['slug']);

        $benefits = $this->chat('شو فوائد عسل السدر؟')->json('reply');
        $this->assertStringContainsString('عسل السدر معروف بـ', $benefits);
        $this->assertStringNotContainsString('ستقوم الشركة بمراجعة الطلب', $benefits);   // ما عاد في النص الرسمي الطويل

        $usage = $this->chat('كيف بستعمل العكبر العدسي؟')->json('reply');
        $this->assertStringContainsString('حبة صغيرة تُمضغ ببطء', $usage);

        // بالإنكليزي: الرد بالإنكليزي
        $en = $this->chat('Tell me about sidr honey', 'en');
        $this->assertStringContainsString('Pick a size', $en->json('reply'));
        $this->assertSame('sidr-honey', $this->cards($en)[0]['slug']);
    }

    public function test_fallback_handles_needs_ordering_questions_and_unknown_messages(): void
    {
        config(['services.llm.key' => null]);

        $need = $this->chat('بدي عسل يقوّي المناعة');
        $this->assertNotEmpty($this->cards($need));
        $this->assertStringContainsString('مو نصيحة طبية', $need->json('reply'));

        $order = $this->chat('كيف بطلب، وشو طرق الدفع والتوصيل؟');
        $this->assertStringContainsString('شام كاش', $order->json('reply'));
        $this->assertTrue($this->actions($order)->contains(fn ($a) => $a['type'] === 'link' && str_starts_with($a['url'], 'https://wa.me/')));

        $types = $this->chat('شو أنواع العسل المتوفرة؟');
        $this->assertStringContainsString('عنا 17 نوع عسل', $types->json('reply'));
        $this->assertTrue($this->actions($types)->contains(fn ($a) => ($a['url'] ?? '') === url('/honey-types')));

        $unknown = $this->chat('شو رأيك بالطقس اليوم؟');
        $this->assertStringContainsString('ما فهمت عليك', $unknown->json('reply'));
        $this->assertGreaterThanOrEqual(3, $this->actions($unknown)->count());

        $enUnknown = $this->chat('what about the weather today?', 'en');
        $this->assertStringContainsString("I didn't quite get that", $enUnknown->json('reply'));
    }

    public function test_greeting_is_personal_for_logged_in_customers(): void
    {
        Http::fake();

        $guest = $this->chat('مرحبا');
        $this->assertStringContainsString('أهلاً بك في', $guest->json('reply'));
        $this->assertNotEmpty($this->actions($guest));

        $user = $this->makeCustomer(['first_name' => 'سلمى']);
        $order = $this->placeOrder($user, ['HONEY-01-500' => 1]);
        $this->actingAs($user);

        $hi = $this->chat('مرحبا');
        $this->assertStringContainsString('أهلين سلمى', $hi->json('reply'));
        $this->assertStringContainsString("طلبك الأخير #{$order->id}", $hi->json('reply'));
        $this->assertSame('وين طلبي؟', $this->actions($hi)[0]['text']);

        $this->actingAs($this->makeBusiness('pharmacist', 'approved'));
        $business = $this->chat('مرحبا');
        $this->assertStringContainsString('أسعارك التجارية (حسم 10%) مفعّلة', $business->json('reply'));

        Http::assertNothingSent();
    }

    public function test_chat_window_welcome_uses_the_customer_name(): void
    {
        $this->get('/honey-types')->assertOk()->assertSeeText('أهلاً بك في عسل إسراء الملكي')->assertDontSee('data-query="وين طلبي؟"', false);

        $this->actingAs($this->makeCustomer(['first_name' => 'سلمى']))
            ->get('/honey-types')
            ->assertOk()
            ->assertSeeText('أهلين سلمى 👋 نوّرت')
            ->assertSee('data-query="وين طلبي؟"', false);
    }

    public function test_message_limit_is_relaxed_for_recording_the_demo(): void
    {
        config(['services.llm.key' => null]);

        for ($i = 0; $i < 15; $i++) {
            $this->chat('مرحبا');
        }
    }
}
