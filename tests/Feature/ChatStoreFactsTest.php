<?php

namespace Tests\Feature;

use App\Models\Offer;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** المساعد يعرف ميزات المتجر الحالية: خصم التجار، العرض الملكي، التطبيق، الخريطة والتتبع وخليتي */
class ChatStoreFactsTest extends TestCase
{
    use StoreFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        Sleep::fake();
        config(['services.llm.key' => 'test-key', 'services.llm.url' => 'https://llm.test/v1/chat/completions', 'services.whatsapp.phone' => '963900000000']);
        Http::fake(['llm.test/*' => Http::response('down', 503)]);   // الذكاء واقف: الجواب من المتجر نفسه
    }

    private function ask(string $message, string $lang = 'ar'): string
    {
        return $this->postJson('/chatbot/message', ['message' => $message], ['Accept-Language' => $lang])->assertOk()->json('reply');
    }

    public function test_visitor_asking_as_a_merchant_hears_the_standard_rates(): void
    {
        foreach (['أنا تاجر، قديش بيطلعلي خصم؟', 'شو نسبة خصم الصيدلي؟', 'في أسعار جملة؟'] as $question) {
            $reply = $this->ask($question);
            $this->assertStringContainsString('الصيدلي 10%', $reply, $question);
            $this->assertStringContainsString('التاجر 15%', $reply, $question);
        }
        $this->assertStringContainsString('15% for merchants', $this->ask('What discount do merchants get?', 'en'));
        Http::assertNothingSent();
    }

    public function test_each_business_hears_only_its_own_rate(): void
    {
        [$special, $usual] = [$this->makeBusiness('merchant'), $this->makeBusiness('merchant')];
        $special->businessProfile->update(['discount_percent' => 25]);

        $this->actingAs($special->fresh());
        $this->assertStringContainsString('حسم 25%', $this->ask('قديش خصمي؟'));
        $this->actingAs($usual->fresh());
        $reply = $this->ask('أنا تاجر شو نسبة الخصم؟');
        $this->assertStringContainsString('حسم 15%', $reply);
        $this->assertStringNotContainsString('25%', $reply);

        $special->businessProfile->update(['discount_percent' => 0]);
        $this->actingAs($special->fresh());
        $this->assertStringContainsString('بالسعر العادي', $this->ask('قديش خصمي؟'));
        $this->actingAs($this->makeBusiness('pharmacist', 'pending'));
        $this->assertStringContainsString('لسا مو معتمد', $this->ask('قديش خصمي؟'));
    }

    public function test_royal_offer_is_explained_and_its_product_stays_hidden(): void
    {
        Offer::query()->update(['is_active' => false]);
        $this->assertStringContainsString('هلأ ما في عرض ملكي', $this->ask('شو هو العرض الملكي؟'));

        $product = $this->variant('HONEY-05-500')->product;
        Offer::create(['product_id' => $product->id, 'discount_type' => Offer::PERCENT, 'discount_value' => 40, 'starts_at' => now()->subHour(), 'ends_at' => now()->addHours(4), 'is_active' => true, 'is_secret' => true]);
        $response = $this->postJson('/chatbot/message', ['message' => 'شو هو العرض الملكي؟'], ['Accept-Language' => 'ar'])->assertOk();
        $this->assertStringContainsString('في واحد هلأ', $response->json('reply'));
        $this->assertStringNotContainsString($product->name_ar, json_encode($response->json(), JSON_UNESCAPED_UNICODE));

        $this->actingAs($this->makeBusiness('merchant'));
        $this->assertStringContainsString('خصمك التجاري', $this->ask('شو هو العرض الملكي؟'));
    }

    public function test_new_features_are_answered_even_when_the_model_is_down(): void
    {
        $this->assertStringContainsString('نعم، للمتجر تطبيق', $this->ask('عندكم تطبيق للموبايل؟'));
        $this->assertStringContainsString('على خريطة', $this->ask('فيني حدد موقعي عالخريطة؟'));
        $this->assertStringContainsString('6 خلايا', $this->ask('شو يعني خليتي؟'));
        $this->assertStringContainsString('إعادة المحاولة', $this->ask('شو بيصير إذا المندوب ما قدر يسلمني؟'));
    }

    public function test_written_numbers_match_the_store_settings(): void
    {
        $facts = file_get_contents(storage_path('app/chatbot_knowledge.json'));
        $this->assertNotNull(json_decode($facts));
        $this->assertStringContainsString(sprintf('صيدلي %d%%، تاجر %d%%', 100 * config('store.business_discounts.pharmacist'), 100 * config('store.business_discounts.merchant')), $facts);
        $this->assertStringContainsString(sprintf('عند اكتمال %d خلايا يكسب الزبون خصم %d%%', config('store.hive.cells'), config('store.hive.percent')), $facts);
    }
}
