<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * المرحلة الخامسة: 🎯 ساعدني اختار، 🔁 رجّعلي طلبي الماضي، وتعديل الكمية من الشات.
 */
class ChatPhase5Test extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
        Http::fake(['llm.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode(['reply' => 'AI', 'products' => []])]]]])]);
    }

    private function chat(string $message, array $extra = [])
    {
        return $this->postJson('/chatbot/message', ['message' => $message] + $extra, ['Accept-Language' => 'ar'])->assertOk();
    }

    private function actions($response): \Illuminate\Support\Collection
    {
        return collect($response->json('blocks'))->where('type', 'actions')->flatMap(fn ($b) => $b['items'])->values();
    }

    private function block($response, string $type): ?array
    {
        return collect($response->json('blocks'))->firstWhere('type', $type);
    }

    public function test_help_me_choose_asks_three_questions_with_buttons_then_suggests(): void
    {
        $step1 = $this->chat('ساعدني اختار');
        $this->assertStringContainsString('لمين العسل', $step1->json('reply'));
        $who = $this->actions($step1)->firstWhere('pick.who', 'kids');
        $this->assertSame('🧒 للأولاد', $who['text']);

        $step2 = $this->chat($who['text'], ['pick' => $who['pick']]);
        $this->assertStringContainsString('لشو بدك ياه', $step2->json('reply'));
        $need = $this->actions($step2)->firstWhere('pick.need', 'taste');
        $this->assertSame(['who' => 'kids', 'need' => 'taste'], $need['pick']);

        $step3 = $this->chat($need['text'], ['pick' => $need['pick']]);
        $budget = $this->actions($step3)->firstWhere('pick.budget', 'low');

        $result = $this->chat($budget['text'], ['pick' => $budget['pick']]);
        $cards = $this->block($result, 'products')['items'];
        $this->assertNotEmpty($cards);
        $this->assertLessThanOrEqual(3, count($cards));
        foreach ($cards as $card) {
            $this->assertSame('honey', $card['category'], $card['slug']);                         // للأولاد: عسل بس، بلا منتجات الخلية
            $chosen = collect($card['variants'])->firstWhere('id', $card['preselect']['variantId']);
            $this->assertLessThanOrEqual(3000, $chosen['price'], $card['slug']);                     // ضمن الميزانية
        }
        $this->assertStringContainsString('تحت عمر السنة', $result->json('reply'));
        $this->assertTrue($this->actions($result)->contains(fn ($a) => ($a['text'] ?? '') === 'ساعدني اختار'));   // من جديد
        Http::assertNothingSent();
    }

    public function test_help_me_choose_by_need_uses_written_benefits(): void
    {
        $result = $this->chat('🛡️ المناعة', ['pick' => ['who' => 'family', 'need' => 'immunity', 'budget' => 'high']]);
        $cards = $this->block($result, 'products')['items'];
        $this->assertNotEmpty($cards);
        $this->assertStringNotContainsString('نصيحة طبية', $result->json('reply'));

        // اختيار غلط بيرجع للسؤال المناسب بدل ما يتعطل
        $this->postJson('/chatbot/message', ['message' => 'x', 'pick' => ['who' => 'aliens']])->assertStatus(422);
    }

    public function test_reorder_refills_the_last_order_with_one_button(): void
    {
        $this->assertSame('navigate', $this->actions($this->chat('رجّعلي طلبي الماضي'))[0]['type']);   // زائر: تسجيل دخول

        $user = $this->makeCustomer();
        $order = $this->placeOrder($user, ['HONEY-05-500' => 2, 'HONEY-01-250' => 1]);
        $this->actingAs($user);

        $res = $this->chat('رجّعلي طلبي الماضي');
        $this->assertStringContainsString("طلبك #{$order->id}", $res->json('reply'));
        $cards = collect($this->block($res, 'products')['items']);
        $sidr = $cards->firstWhere('preselect.variantId', $this->variant('HONEY-05-500')->id);
        $this->assertSame(2, $sidr['preselect']['qty']);
        $this->assertSame(1, $cards->firstWhere('preselect.variantId', $this->variant('HONEY-01-250')->id)['preselect']['qty']);
        $this->assertSame('add_all', $this->actions($res)[0]['type']);
        $this->assertSame('🔁 رجّع الطلب للسلة', $this->actions($res)[0]['labelAr']);

        // منتج نفد: بيطلع تنبيه وما بينحط
        $this->variant('HONEY-01-250')->update(['stock_quantity' => 0]);
        $res = $this->chat('نفس طلبي الماضي');
        $this->assertStringContainsString('مو متوفر هلق', $res->json('reply'));
        $this->assertCount(1, $this->block($res, 'products')['items']);
        Http::assertNothingSent();
    }

    public function test_checkout_inside_the_chat(): void
    {
        $sidr = $this->variant('HONEY-05-500');
        $cart = ['cart' => [['variantId' => $sidr->id, 'qty' => 1]]];

        // زائر: تسجيل دخول أول، وبيرجع لنفس الصفحة
        $guest = $this->chat('بدي اكمل الطلب', $cart + ['page' => '/honey-types']);
        $this->assertStringContainsString('/access?return=%2Fhoney-types', $this->actions($guest)[0]['url']);
        $this->assertNull($this->block($guest, 'checkout'));

        $this->actingAs($this->makeCustomer());
        $this->assertStringContainsString('سلتك فاضية', $this->chat('كمّل الطلب')->json('reply'));   // السلة فاضية

        $ok = $this->chat('كمّل الطلب', $cart);
        $this->assertSame(['type' => 'checkout'], $this->block($ok, 'checkout'));
        $this->assertStringContainsString('راجع طلبك', $ok->json('reply'));
        $this->assertSame('checkout', $this->block($this->chat('checkout', $cart), 'checkout')['type']);

        // "بدي اطلب عسل السدر" = إضافة منتج، مو إتمام الطلب
        $this->assertNull($this->block($this->chat('بدي اطلب عسل السدر', $cart), 'checkout'));
        Http::assertSentCount(1);
    }

    public function test_quantity_can_be_changed_from_the_chat(): void
    {
        $sidr = $this->variant('HONEY-05-500');
        $sidr->update(['stock_quantity' => 5]);
        $cart = ['cart' => [['variantId' => $sidr->id, 'qty' => 1]]];

        $set = $this->chat('خليهن 3', $cart);
        $this->assertSame(['type' => 'cart_set', 'variantId' => $sidr->id, 'qty' => 3], $this->block($set, 'cart_set'));
        $this->assertSame(3, $this->block($set, 'cart')['lines'][0]['qty']);
        $this->assertStringContainsString('صارت كمية عسل السدر', $set->json('reply'));

        $this->assertSame(2, $this->block($this->chat('زيد وحدة', $cart), 'cart_set')['qty']);
        $this->assertSame(0, $this->block($this->chat('نقّص وحدة', $cart), 'cart_set')['qty']);       // من 1 لـ 0 = بينشال
        $this->assertSame(5, $this->block($this->chat('خلي السدر 9', $cart), 'cart_set')['qty']);    // ضمن المخزون
        $this->assertStringContainsString('هاد كل المتوفر', $this->chat('خلي السدر 9', $cart)->json('reply'));

        // منتجين بالسلة وما ذكر أيهن: بيسأل بأزرار
        $thorn = $this->variant('HONEY-01-500');
        $two = ['cart' => [['variantId' => $sidr->id, 'qty' => 1], ['variantId' => $thorn->id, 'qty' => 2]]];
        $ask = $this->chat('زيد وحدة', $two);
        $this->assertStringContainsString('أي منتج', $ask->json('reply'));
        $this->assertCount(2, $this->actions($ask));
        $this->assertSame(3, $this->block($this->chat($this->actions($ask)[1]['text'], $two), 'cart_set')['qty']);   // الأشواك 2 → 3

        Http::assertNothingSent();

        // منتج مو بالسلة: مو تعديل كمية (بيروح للمساعد العادي)
        $this->assertNull($this->block($this->chat('زيد عسل الزعتر', $cart), 'cart_set'));
    }
}
