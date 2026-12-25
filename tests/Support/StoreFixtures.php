<?php

namespace Tests\Support;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * مساعدات لإنشاء بيانات الاختبار (حسابات، طلبات) بسرعة ووضوح.
 */
trait StoreFixtures
{
    protected function makeCustomer(array $overrides = []): User
    {
        $verifiedAt = array_key_exists('email_verified_at', $overrides) ? $overrides['email_verified_at'] : now();
        unset($overrides['email_verified_at']);

        $user = User::create(array_merge([
            'tier_id'    => CustomerTier::where('slug', 'retail')->value('id'),
            'first_name' => 'زبون',
            'last_name'  => 'تجربة',
            'email'      => 'customer-' . Str::lower(Str::random(8)) . '@test.local',
            'phone'      => '09' . random_int(10000000, 99999999),
            'password'   => 'secret-pass-1',
            'role'       => 'retail_customer',
            'is_active'  => true,
        ], $overrides));

        $user->forceFill(['email_verified_at' => $verifiedAt])->save();

        return $user;
    }

    protected function makeBusiness(string $type = 'pharmacist', string $approval = 'approved'): User
    {
        $user = $this->makeCustomer([
            'tier_id' => CustomerTier::where('slug', $type === 'pharmacist' ? 'pharmacist' : 'merchant')->value('id')
                ?? CustomerTier::where('slug', 'retail')->value('id'),
            'role'    => 'business_customer',
        ]);

        BusinessProfile::create([
            'user_id'         => $user->id,
            'business_type'   => $type,
            'business_name'   => 'نشاط تجربة',
            'approval_status' => $approval,
        ]);

        return $user->fresh();
    }

    protected function makeAdmin(): User
    {
        return $this->makeCustomer(['role' => 'admin', 'first_name' => 'مدير']);
    }

    protected function variant(string $sku): ProductVariant
    {
        return ProductVariant::where('sku', $sku)->firstOrFail();
    }

    /** يطلب عبر الـ endpoint الحقيقي ويُرجع الطلب المحفوظ */
    protected function placeOrder(User $user, array $items, array $extra = []): Order
    {
        $response = $this->actingAs($user)->postJson('/orders', array_merge([
            'city_code'      => 'damascus',
            'area'           => 'المزة',
            'street_address' => 'المزة - شارع الجلاء - بناء 7',
            'items'          => array_map(fn ($qty, $sku) => [
                'product_variant_id' => $this->variant($sku)->id,
                'quantity'           => $qty,
            ], $items, array_keys($items)),
        ], $extra));

        $response->assertCreated();

        return Order::findOrFail($response->json('order.id'));
    }
}
