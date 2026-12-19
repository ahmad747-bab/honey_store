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

    public function test_status_comes_from_the_account_service(): void
    {
        $service = app(\App\Services\Store\Contracts\AccountService::class);

        $this->assertNull($service->businessStatus($this->makeCustomer()));
        $this->assertSame(
            ['type' => 'merchant', 'name' => 'نشاط تجربة', 'status' => 'approved', 'discountPercent' => 15],
            $service->businessStatus($this->makeBusiness('merchant', 'approved')),
        );
    }
}
