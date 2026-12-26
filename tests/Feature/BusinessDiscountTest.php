<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\Offer;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminBusiness;
use App\Services\MobileApp\AppNotifications;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** خصم خاص لحساب تجاري بعينه: يحدده الأدمن عند الموافقة أو بعدها، ويظهر لصاحبه وحده بالموقع والتطبيق */
class BusinessDiscountTest extends TestCase
{
    use StoreFixtures;

    private const SKU = 'HONEY-05-500';

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Offer::query()->update(['is_active' => false]);
        $this->admin = $this->makeAdmin();
        $this->variant(self::SKU)->update(['base_price' => 2000, 'cost_price' => 1200]);
    }

    private function send(BusinessProfile $profile, string $action, array $data)
    {
        $seen = app(AdminBusiness::class)->find($profile->id)['seen'];

        return $this->actingAs($this->admin)->from('/admin/business')->post("/admin/business/{$profile->id}/{$action}", $data + ['seen' => $seen]);
    }

    private function approve(User $user, array $rate = [])
    {
        return $this->send($user->businessProfile, 'decide', $rate + ['decision' => 'approve', 'checked' => 1]);
    }

    private function discount(User $user, string $rate, int|string|null $percent = null)
    {
        return $this->send($user->businessProfile, 'discount', ['rate' => $rate, 'percent' => $percent]);
    }

    private function price(User $user): float
    {
        return $this->variant(self::SKU)->priceFor($user->fresh(), 1);
    }

    public function test_approval_keeps_the_standard_rate_unless_the_admin_sets_a_special_one(): void
    {
        [$usual, $kept, $special] = [$this->makeBusiness('merchant', 'pending'), $this->makeBusiness('merchant', 'pending'), $this->makeBusiness('merchant', 'pending')];
        $this->approve($usual)->assertSessionHas('done');
        // كتب رقم ورجع اختار النسبة العادية: الرقم ما إله أثر
        $this->approve($kept, ['rate' => 'standard', 'percent' => 40])->assertSessionHas('done');
        $this->approve($special, ['rate' => 'special', 'percent' => '٢٥'])->assertSessionHas('done');

        $this->assertSame([1700.0, 1700.0, 1500.0], [$this->price($usual), $this->price($kept), $this->price($special)]);
        $this->assertNull($usual->businessProfile->fresh()->discount_percent);
        $this->assertNull($kept->businessProfile->fresh()->discount_percent);
        $this->actingAs($this->admin)->get('/admin/business')->assertSee('خصم خاص 25%')->assertDontSee('خصم خاص 15%');
        $this->get("/admin/business?account={$special->businessProfile->id}")->assertSee('خصمه هلأ 25%')->assertSee('النسبة العادية 15%')->assertSee('بخصم خاص 25%')->assertSee('غيّر خصمه');
    }

    public function test_limits_are_zero_to_fifty_whole_numbers(): void
    {
        $user = $this->makeBusiness('merchant');
        foreach (['51', '-1', '12.5', 'abc', '', null] as $bad) {
            $this->discount($user, 'special', $bad)->assertSessionHasErrors('percent');
        }
        $this->discount($user, 'free', 10)->assertSessionHasErrors('rate');
        $this->assertSame(1700.0, $this->price($user));

        $this->discount($user, 'special', 50)->assertSessionHas('done');
        $this->assertSame(1000.0, $this->price($user));
        $this->discount($user, 'special', 0)->assertSessionHas('done');
        $this->assertSame(2000.0, $this->price($user));
        $this->actingAs($user->fresh())->get('/')->assertOk()->assertSeeText('حساب تاجر معتمد')->assertDontSeeText('أسعارك التجارية');

        $pending = $this->makeBusiness('merchant', 'pending');
        $this->discount($pending, 'special', 20)->assertSessionHasErrors('business');
        $this->approve($pending, ['rate' => 'special', 'percent' => 51])->assertSessionHasErrors('percent');
        $this->assertSame('pending', $pending->businessProfile->fresh()->approval_status);
    }

    public function test_change_applies_to_new_orders_only(): void
    {
        $user = $this->makeBusiness('merchant');
        $old = $this->placeOrder($user, [self::SKU => 2]);
        $this->discount($user, 'special', 30)->assertSessionHas('done');
        $new = $this->placeOrder($user->fresh(), [self::SKU => 2]);

        $this->assertSame([3400.0, 1700.0], [(float) $old->fresh()->total_price, (float) $old->items()->first()->unit_price]);
        $this->assertSame([2800.0, 1400.0], [(float) $new->total_price, (float) $new->items()->first()->unit_price]);
    }

    public function test_nobody_else_is_affected_or_sees_it(): void
    {
        [$user, $other, $customer] = [$this->makeBusiness('merchant'), $this->makeBusiness('merchant'), $this->makeCustomer()];
        $this->discount($user, 'special', 30);

        $this->assertSame([1400.0, 1700.0, 2000.0], [$this->price($user), $this->price($other), $this->price($customer)]);
        $this->actingAs($user->fresh())->get('/')->assertSeeText('حسم 30% مفعّل');
        $this->actingAs($other->fresh())->get('/')->assertSeeText('حسم 15% مفعّل')->assertDontSeeText('حسم 30%');
        $this->post("/admin/business/{$other->businessProfile->id}/discount", ['rate' => 'special', 'percent' => 50, 'seen' => 'x'])->assertForbidden();
        $this->get("/admin/business/{$user->businessProfile->id}/price?rate=special&percent=50")->assertForbidden();
    }

    public function test_the_app_shows_and_charges_the_special_price(): void
    {
        $user = $this->makeBusiness('merchant');
        $this->discount($user, 'special', 30);
        $url = '/app/api/products/sidr-honey--' . $this->variant(self::SKU)->id;
        $product = fn () => $this->getJson($url)->assertOk()->json('product');

        $this->actingAs($user->fresh(), 'sanctum');
        $this->assertEquals([2000, 1400], [$product()['retailPrice'], $product()['professionalPrice']]);
        $this->actingAs($this->makeBusiness('merchant'), 'sanctum');
        $this->assertEquals(1700, $product()['professionalPrice']);

        // خصم 0: يرى التطبيق السعر العادي والعروض متل أي زبون
        $this->discount($user, 'special', 0);
        $this->actingAs($user->fresh(), 'sanctum');
        $this->assertEquals([2000, false], [$product()['retailPrice'], array_key_exists('professionalPrice', $product())]);
    }

    public function test_better_offer_still_wins_and_never_adds_up(): void
    {
        $user = $this->makeBusiness('merchant');
        Offer::create(['product_id' => $this->variant(self::SKU)->product_id, 'title_ar' => 'عرض', 'title_en' => 'Offer', 'discount_type' => Offer::PERCENT, 'discount_value' => 20, 'starts_at' => now()->subHour(), 'ends_at' => now()->addDays(3), 'is_active' => true]);
        $this->assertSame(1600.0, $this->price($user));
        $this->discount($user, 'special', 30);
        $this->assertSame(1400.0, $this->price($user));
    }

    public function test_back_to_standard_history_notice_and_live_refresh(): void
    {
        $user = $this->makeBusiness('pharmacist');
        $notice = fn () => collect(app(AppNotifications::class)->list($user->fresh(), 'account', null, 20)['notifications'])->firstWhere('type', 'business_approved');
        $first = $notice();
        $stamp = app(AdminBoard::class)->stamp();

        $this->discount($user, 'standard')->assertSessionHasErrors('business');   // هي نسبته أصلاً
        $this->discount($user, 'special', 20)->assertSessionHas('done');
        $this->assertNotSame($stamp, app(AdminBoard::class)->stamp());
        $this->assertNotSame($first['id'], $notice()['id']);
        $this->assertStringContainsString('20%', json_encode($notice(), JSON_UNESCAPED_UNICODE));
        $this->discount($user, 'standard')->assertSessionHas('done');
        $this->assertSame(1800.0, $this->price($user));

        $profile = $user->businessProfile->fresh();
        $this->assertNull($profile->discount_percent);
        $this->assertSame(['من 10% لـ 20%', 'من 20% لـ 10%'], array_column($profile->reviews, 'note'));
    }

    public function test_withdrawing_clears_it_and_old_copy_is_refused(): void
    {
        $user = $this->makeBusiness('merchant');
        $seen = app(AdminBusiness::class)->find($user->businessProfile->id)['seen'];
        $this->discount($user, 'special', 30);
        $this->actingAs($this->admin)->post("/admin/business/{$user->businessProfile->id}/discount", ['rate' => 'special', 'percent' => 40, 'seen' => $seen])->assertSessionHasErrors('business');
        $this->assertSame(1400.0, $this->price($user));

        $this->send($user->businessProfile, 'decide', ['decision' => 'withdraw', 'note' => 'انتهت الرخصة']);
        $this->assertSame(2000.0, $this->price($user));
        $this->approve($user);
        $this->assertSame(1700.0, $this->price($user));
    }

    public function test_preview_shows_the_real_price_and_warns_below_cost(): void
    {
        $user = $this->makeBusiness('merchant', 'pending');
        $url = "/admin/business/{$user->businessProfile->id}/price?rate=special&percent=";
        $this->actingAs($this->admin)->get($url . '20')->assertOk()->assertSee('بياخد خصم 20%')->assertSee('1,600');
        $this->get($url . '50')->assertSee('تحت الكلفة')->assertSee('1,000');
        $this->get($url . '70')->assertOk()->assertSee('من 0 لـ 50');
        $this->get($url)->assertOk()->assertSee('اكتب النسبة الخاصة');
        $this->get("/admin/business/{$user->businessProfile->id}/price?rate=standard")->assertSee('بياخد خصم 15%')->assertDontSee('خاص فيه');
        $this->assertNull($user->businessProfile->fresh()->discount_percent);
    }
}
