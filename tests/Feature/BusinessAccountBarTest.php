<?php

namespace Tests\Feature;

use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * الحساب التجاري (صيدلي / تاجر) يتميّز في كل الصفحات:
 * شريط حالة تحت الهيدر + شارة بجانب الاسم. الزبون العادي والزائر لا يريانهما.
 */
class BusinessAccountBarTest extends TestCase
{
    use StoreFixtures;

    public function test_approved_pharmacist_sees_active_discount_bar_and_badge(): void
    {
        $this->actingAs($this->makeBusiness('pharmacist', 'approved'))
            ->get('/')
            ->assertOk()
            ->assertSee('data-business-status="approved"', false)
            ->assertSee('data-business-badge="pharmacist"', false)
            ->assertSeeText('حساب صيدلي معتمد · حسم 10% مفعّل على كل الأسعار');
    }

    public function test_pending_merchant_sees_review_bar_with_promised_discount(): void
    {
        $this->actingAs($this->makeBusiness('merchant', 'pending'))
            ->get('/honey-types')
            ->assertOk()
            ->assertSee('data-business-status="pending"', false)
            ->assertSee('biz-badge--pending', false)
            ->assertSeeText('حسابك التجاري (تاجر) قيد المراجعة — بعد الاعتماد يتفعّل لك حسم 15% على كل الأسعار.');
    }

    public function test_rejected_account_sees_contact_bar(): void
    {
        config(['services.whatsapp.phone' => '963900000000']);

        $this->actingAs($this->makeBusiness('merchant', 'rejected'))
            ->get('/about')
            ->assertOk()
            ->assertSee('data-business-status="rejected"', false)
            ->assertSeeText('لم يُعتمد حسابك التجاري بعد — تواصل معنا لتفعيله.')
            ->assertSee('https://wa.me/963900000000', false);
    }

    public function test_bar_follows_english(): void
    {
        $this->getJson('/lang/en');

        $this->actingAs($this->makeBusiness('pharmacist', 'approved'))
            ->get('/')
            ->assertSeeText('Approved Pharmacist account · 10% off all prices is active');
    }

    public function test_bar_shows_on_account_pages_too(): void
    {
        $this->actingAs($this->makeBusiness('pharmacist', 'pending'))
            ->get('/account')
            ->assertOk()
            ->assertSee('data-business-status="pending"', false);
    }

    public function test_regular_customer_and_guest_see_no_bar_or_badge(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertDontSee('data-business-status', false)
            ->assertDontSee('data-business-badge', false);

        $this->actingAs($this->makeCustomer())
            ->get('/')
            ->assertOk()
            ->assertDontSee('data-business-status', false)
            ->assertDontSee('data-business-badge', false);
    }

    public function test_approved_account_sees_struck_base_price_and_trade_tag(): void
    {
        $variant = $this->variant('HONEY-01-500');
        $base = (float) $variant->base_price;
        $trade = min($base, max(5, round($base * 0.9 / 5) * 5));

        $response = $this->actingAs($this->makeBusiness('pharmacist', 'approved'))->get('/honey-types')->assertOk();

        $response->assertSee('data-trade-price', false)
            ->assertSee('<s class="trade-old text-[11px]" x-text="formatPrice(' . $base . ')">' . number_format($base) . '</s>', false)
            ->assertSeeText('سعرك التجاري · حسم 10%')
            ->assertSeeText(number_format($trade) . ' ليرة جديدة');

        $this->actingAs($this->makeBusiness('merchant', 'approved'))->get('/bee-products')
            ->assertOk()
            ->assertSeeText('سعرك التجاري · حسم 15%');
    }

    public function test_pending_and_regular_accounts_see_no_trade_price(): void
    {
        $this->actingAs($this->makeBusiness('pharmacist', 'pending'))->get('/honey-types')
            ->assertOk()->assertDontSee('data-trade-price', false);

        $this->actingAs($this->makeCustomer())->get('/honey-types')
            ->assertOk()->assertDontSee('data-trade-price', false);

        $this->get('/bee-products')->assertOk()->assertDontSee('data-trade-price', false);
    }

    public function test_trade_price_is_rounded_to_nearest_five_in_display_and_order(): void
    {
        $variant = $this->variant('HONEY-01-500');
        $variant->update(['base_price' => 350]); // 15% = 297.5 → 300
        $merchant = $this->makeBusiness('merchant', 'approved');

        $this->assertSame(300.0, $variant->fresh()->priceFor($merchant, 1));
        $this->assertSame(315.0, $variant->fresh()->priceFor($this->makeBusiness('pharmacist', 'approved'), 1)); // 10% = 315
        $this->assertSame(350.0, $variant->fresh()->priceFor($this->makeCustomer(), 1));

        $order = $this->placeOrder($merchant, ['HONEY-01-500' => 2]);
        $this->assertEquals(300, $order->items()->first()->unit_price);
        $this->assertEquals(600, $order->total_price);
    }

    public function test_admin_can_approve_and_reject_from_the_command_line(): void
    {
        $user = $this->makeBusiness('pharmacist', 'pending');

        $this->artisan('store:business')->assertSuccessful();
        $this->artisan('store:business', ['email' => $user->email, 'action' => 'approve'])->assertSuccessful();
        $this->assertSame('approved', $user->businessProfile()->value('approval_status'));

        $this->artisan('store:business', ['email' => $user->email, 'action' => 'reject'])->assertSuccessful();
        $this->assertSame('rejected', $user->businessProfile()->value('approval_status'));

        $this->artisan('store:business', ['email' => $user->email, 'action' => 'delete'])->assertExitCode(2);
        $this->artisan('store:business', ['email' => 'nobody@test.local', 'action' => 'approve'])->assertFailed();
        $this->artisan('store:business', ['email' => $this->makeCustomer()->email, 'action' => 'approve'])->assertFailed();
    }

    public function test_status_comes_from_the_account_service(): void
    {
        $service = app(\App\Services\Store\Contracts\AccountService::class);

        $this->assertNull($service->businessStatus($this->makeCustomer()));
        $this->assertSame(
            ['type' => 'merchant', 'name' => 'نشاط تجربة', 'status' => 'approved', 'discountPercent' => 15, 'needsReply' => false, 'unfinished' => false, 'note' => null],
            $service->businessStatus($this->makeBusiness('merchant', 'approved')),
        );
    }
}
