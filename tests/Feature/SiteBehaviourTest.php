<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * اللغة المحفوظة، صفحات الأخطاء، والشات بوت (بدون اتصال حقيقي بالإنترنت).
 */
class SiteBehaviourTest extends TestCase
{
    // ───────── اللغة ─────────

    public function test_default_language_is_arabic(): void
    {
        $this->get('/honey-types')->assertSee('<html lang="ar" dir="rtl"', false);
    }

    public function test_language_choice_is_saved_in_session_and_cookie(): void
    {
        $this->getJson('/lang/en')->assertNoContent()->assertCookie('locale', 'en');

        $this->get('/honey-types')->assertSee('<html lang="en" dir="ltr"', false)->assertSee('Luxury Royal Honey Collection');
        $this->get('/about')->assertSee('About the Company');
    }

    public function test_language_cookie_alone_is_enough_on_a_new_visit(): void
    {
        $this->withCookie('locale', 'en')->get('/bee-products')->assertSee('<html lang="en"', false);
    }

    public function test_unsupported_language_is_ignored(): void
    {
        $this->getJson('/lang/fr')->assertNoContent()->assertCookieMissing('locale');
        $this->get('/')->assertSee('<html lang="ar"', false);
    }

    // ───────── صفحات الأخطاء ─────────

    public function test_custom_404_page(): void
    {
        $this->get('/this-page-does-not-exist')->assertNotFound()->assertSee('هذه الصفحة غير موجودة')->assertSee('Page not found');
    }

    // ───────── الشات بوت ─────────

    public function test_chatbot_greeting(): void
    {
        $this->postJson('/chatbot/message', ['message' => 'مرحبا'])->assertOk()->assertJsonPath('reply', fn ($r) => str_contains($r, 'أهلاً بك'));
    }

    public function test_chatbot_without_ai_key_answers_cheapest_from_live_prices(): void
    {
        config(['services.llm.key' => null]);

        $reply = $this->postJson('/chatbot/message', ['message' => 'شو أرخص عسل عندكم؟'])->assertOk()->json('reply');

        $this->assertStringContainsString('أرخص عبوة عسل متوفرة', $reply);
        $this->assertStringContainsString('عسل الأشواك', $reply);   // 30 غ بـ 100
    }

    public function test_chatbot_sends_live_catalog_to_the_ai_and_cleans_the_reply(): void
    {
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions', 'services.llm.model' => 'test-model']);
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => 'أرخص عسل هو **عسل الأشواك**']]]])]);

        $this->postJson('/chatbot/message', ['message' => 'شو أرخص عسل؟'])
            ->assertOk()->assertJsonPath('reply', 'أرخص عسل هو عسل الأشواك');

        Http::assertSent(function ($request) {
            $system = $request['messages'][0]['content'] ?? '';

            return $request->hasHeader('Authorization', 'Bearer test-key')
                && $request['model'] === 'test-model'
                && str_contains($system, 'ملخص الأسعار')
                && str_contains($system, 'عسل السدر');
        });
    }

    public function test_chatbot_falls_back_when_ai_fails(): void
    {
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
        Http::fake(['llm.test/*' => Http::response(['error' => 'blocked'], 403)]);

        $this->postJson('/chatbot/message', ['message' => 'شو أرخص عسل؟'])
            ->assertOk()->assertJsonPath('reply', fn ($r) => str_contains($r, 'عسل الأشواك'));
    }

    public function test_chatbot_rejects_empty_or_too_long_messages(): void
    {
        $this->postJson('/chatbot/message', ['message' => ''])->assertStatus(422);
        $this->postJson('/chatbot/message', ['message' => str_repeat('أ', 1001)])->assertStatus(422);
    }
}
