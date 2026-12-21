<?php

namespace Tests\Feature;

use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * صفحة المساعد الكاملة: نفس المحادثة بوضع "صفحة"، زر تصغير بدل زر الفتح العائم،
 * سلتك وآخر طلب، ورابط المساعد + زر التوسيع في باقي الصفحات.
 */
class AssistantPageTest extends TestCase
{
    use StoreFixtures;

    public function test_assistant_page_renders_the_chat_in_page_mode(): void
    {
        $this->get('/assistant')
            ->assertOk()
            ->assertSee('hc-page-mode is-open', false)
            ->assertSee('id="hc-shrink"', false)
            ->assertSee('id="hc-mic"', false)
            ->assertDontSee('id="hc-toggle"', false)   // لا نافذة عائمة ثانية فوق الصفحة
            ->assertDontSee('id="hc-expand"', false)
            ->assertSeeText('مساعد إسراء الذكي')
            ->assertSeeText('شو أنسب عسل للسعال؟')
            ->assertSee('/access?return=%2Fassistant', false);
    }

    public function test_latest_order_card_for_logged_in_customer(): void
    {
        $user = $this->makeCustomer();
        $order = $this->placeOrder($user, ['HONEY-01-500' => 1]);

        $this->actingAs($user)->get('/assistant')
            ->assertOk()
            ->assertSee('#' . $order->id)
            ->assertSee('#order-' . $order->id, false)
            ->assertSeeText('المرحلة 1 من 5');
    }

    public function test_other_pages_offer_expand_and_the_assistant_link(): void
    {
        foreach (['/', '/honey-types', '/bee-products', '/about'] as $url) {
            $this->get($url)
                ->assertOk()
                ->assertSee('id="hc-expand"', false)
                ->assertSee('id="hc-toggle"', false)
                ->assertSee('data-assistant-url="' . route('assistant') . '"', false)
                ->assertSee('nav-ai', false)
                ->assertSee('hc-arrive-page', false);
        }
    }

    public function test_assistant_page_in_english(): void
    {
        $this->getJson('/lang/en');

        $this->get('/assistant')->assertOk()->assertSeeText('Esraa AI Assistant')->assertSeeText('Which honey is best for a cough?');
    }

    public function test_chat_can_read_replies_aloud_and_auto_reads_after_a_voice_question(): void
    {
        // السلوك نفسه مجرَّب بالمتصفح (صوت سوري، تقطيع جمل، إيقاف، قراءة تلقائية بعد المايك)؛ هون منتأكد إنه موجود بالصفحة
        $this->get('/honey-types')
            ->assertOk()
            ->assertSee(route('chatbot.voice'), false)          // صوت Gemini من السيرفر أولاً
            ->assertSee('window.speechSynthesis', false)          // واحتياطاً صوت المتصفح
            ->assertSee("className = 'hc-speak'", false)
            ->assertSee('autoSpeak = true; submitQuestion(input.value);', false)
            ->assertSee('ما قدرت جيب الصوت هلق', false);
    }
}
