<?php

namespace Tests\Feature;

use App\Services\Store\Contracts\OrderService;
use Illuminate\Support\Facades\Http;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * المساعد: التنقل بزر، "وين طلبي؟" ببطاقة تتبع، والإلغاء بزر تأكيد — لطلبات الزبون نفسه فقط.
 */
class ChatNavigationTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions']);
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

    public function test_navigation_is_always_a_button_and_account_pages_ask_guests_to_log_in(): void
    {
        Http::fake();

        $guest = $this->actions($this->chat('خدني على طلباتي', ['page' => '/honey-types']));
        $this->assertSame('navigate', $guest[0]['type']);
        $this->assertStringContainsString('/access?return=%2Faccount%2Forders', $guest[0]['url']);

        $this->actingAs($this->makeCustomer());
        $this->assertSame(route('account.orders'), $this->actions($this->chat('خدني على طلباتي'))[0]['url']);
        $this->assertSame(route('account.orders'), $this->actions($this->chat('طلباتي'))[0]['url']);
        $this->assertSame(url('/honey-types'), $this->actions($this->chat('وديني على صفحة انواع العسل'))[0]['url']);
        $this->assertSame('open_cart', $this->actions($this->chat('افتح السلة'))[0]['type']);
        $this->assertSame(url('/bee-products'), $this->actions($this->chat('take me to bee products'))[0]['url']);

        Http::assertNothingSent();
    }

    public function test_where_is_my_order_shows_a_tracking_card(): void
    {
        Http::fake();

        // زائر
        $this->assertStringContainsString('/access', $this->actions($this->chat('وين طلبي؟'))[0]['url']);

        // بلا طلبات
        $user = $this->makeCustomer();
        $this->actingAs($user);
        $this->assertNull($this->block($this->chat('وين طلبي؟'), 'order'));

        // آخر طلب
        $first = $this->placeOrder($user, ['HONEY-01-500' => 1]);
        $latest = $this->placeOrder($user, ['HONEY-01-250' => 2]);
        app(OrderService::class)->setStatus($latest->id, 'out_for_delivery');

        $response = $this->chat('وين صار طلبي؟');
        $order = $this->block($response, 'order');
        $this->assertSame($latest->id, $order['id']);
        $this->assertSame('out_for_delivery', $order['status']);
        $this->assertTrue(collect($order['steps'])->firstWhere('key', 'out_for_delivery')['current']);
        $this->assertTrue(collect($order['steps'])->firstWhere('key', 'pending')['done']);
        $this->assertFalse(collect($order['steps'])->firstWhere('key', 'delivered')['done']);
        $this->assertNotNull(collect($order['steps'])->firstWhere('key', 'out_for_delivery')['at']);
        $this->assertStringEndsWith('#order-' . $latest->id, $this->actions($response)[0]['url']);

        // طلب محدد بالرقم
        $this->assertSame($first->id, $this->block($this->chat('شو صار بطلب ' . $first->id), 'order')['id']);

        Http::assertNothingSent();
    }

    public function test_cannot_see_someone_elses_order(): void
    {
        Http::fake();
        $other = $this->placeOrder($this->makeCustomer(), ['HONEY-01-500' => 1]);
        $me = $this->makeCustomer();
        $this->placeOrder($me, ['HONEY-01-500' => 1]);
        $this->app['auth']->forgetGuards();

        $this->actingAs($me);
        $response = $this->chat('شو صار بطلب ' . $other->id);

        $this->assertNull($this->block($response, 'order'));
        $this->assertStringContainsString('ما لقيت', $response->json('reply'));
    }

    public function test_cancel_offers_a_confirm_button_only_for_pending_orders(): void
    {
        Http::fake();
        $user = $this->makeCustomer();
        $order = $this->placeOrder($user, ['HONEY-01-500' => 1]);
        $this->actingAs($user);

        $cancel = $this->actions($this->chat('بدي الغي طلبي'))->firstWhere('type', 'cancel_order');
        $this->assertSame($order->id, $cancel['orderId']);
        $this->assertSame(route('account.orders.cancel', $order->id), $cancel['url']);

        // الزر ينفّذ عبر نفس رابط صفحة طلباتي (JSON)
        $this->postJson($cancel['url'])->assertOk()->assertJsonPath('status', 'cancelled');
        $this->postJson($cancel['url'])->assertStatus(409)->assertJsonPath('status', 'not_cancellable');

        // طلب مؤكَّد: لا زر إلغاء
        $confirmed = $this->placeOrder($user, ['HONEY-01-250' => 1]);
        app(OrderService::class)->setStatus($confirmed->id, 'confirmed');
        $this->app['auth']->forgetGuards();
        $this->actingAs($user);
        $response = $this->chat('الغي الطلب ' . $confirmed->id);
        $this->assertNull($this->actions($response)->firstWhere('type', 'cancel_order'));
        $this->assertSame($confirmed->id, $this->block($response, 'order')['id']);
    }

    public function test_removing_from_cart_is_not_mistaken_for_cancelling_an_order(): void
    {
        Http::fake();
        $this->actingAs($this->makeCustomer());
        $v = $this->variant('HONEY-01-500');

        $actions = $this->actions($this->chat('الغي الاشواك من السلة شيلو', ['cart' => [['variantId' => $v->id, 'qty' => 1]]]));

        $this->assertNull($actions->firstWhere('type', 'cancel_order'));
        $this->assertNotNull($actions->firstWhere('type', 'remove_from_cart'));
    }

    public function test_the_model_can_suggest_a_whitelisted_page_only(): void
    {
        Http::fake(['llm.test/*' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => json_encode(['reply' => 'بتلاقيها بصفحة العسل', 'products' => [], 'navigate' => 'honey'])]]]])
            ->push(['choices' => [['message' => ['content' => json_encode(['reply' => 'تفضل', 'products' => [], 'navigate' => 'https://evil.test'])]]]]),
        ]);

        $this->assertSame(url('/honey-types'), $this->actions($this->chat('وين بلاقي كل الأنواع مع الصور والفوائد بالتفصيل؟'))->firstWhere('type', 'navigate')['url']);
        $this->assertNull($this->actions($this->chat('ودّيني على موقع تاني لو سمحت يا حلو'))->firstWhere('type', 'navigate'));
    }
}
