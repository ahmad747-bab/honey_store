<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\User;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/**
 * العنوان بالمحافظة والمنطقة والخريطة، ملاحظة المندوب، العنوان في التسجيل، وتتبّع الطلب.
 */
class DeliveryAndTrackingTest extends TestCase
{
    use StoreFixtures;

    private function item(): array
    {
        return [['product_variant_id' => $this->variant('HONEY-05-500')->id, 'quantity' => 1]];
    }

    public function test_new_address_with_map_pin_and_courier_note_is_saved(): void
    {
        $user = $this->makeCustomer();

        $id = $this->actingAs($user)->postJson('/orders', [
            'city_code' => 'aleppo', 'area' => 'الفرقان', 'street_address' => 'شارع الجامعة، بناء 4',
            'details' => 'الطابق الثالث، مقابل الصيدلية', 'latitude' => 36.2135, 'longitude' => 37.1281,
            'delivery_notes' => 'اتصل قبل الوصول', 'items' => $this->item(),
        ])->assertCreated()->assertJsonPath('order.address.cityCode', 'aleppo')->json('order.id');

        $order = Order::with(['address', 'delivery'])->find($id);
        $this->assertSame('حلب', $order->address->city);
        $this->assertSame('aleppo', $order->address->city_code);
        $this->assertSame('الفرقان', $order->address->area);
        $this->assertSame('الطابق الثالث، مقابل الصيدلية', $order->address->details);
        $this->assertEqualsWithDelta(36.2135, $order->address->latitude, 0.00001);
        $this->assertEqualsWithDelta(37.1281, $order->address->longitude, 0.00001);
        $this->assertSame('اتصل قبل الوصول', $order->delivery->delivery_notes);
        $this->assertTrue($order->address()->first()->is_default);
    }

    public function test_whatsapp_summary_includes_area_map_link_and_note(): void
    {
        $url = $this->actingAs($this->makeCustomer())->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'شارع الجلاء',
            'latitude' => 33.5, 'longitude' => 36.25, 'delivery_notes' => 'الجرس لا يعمل', 'items' => $this->item(),
        ])->assertCreated()->json('order.whatsapp_url');

        $text = urldecode($url);
        $this->assertStringContainsString('دمشق - المزة - شارع الجلاء', $text);
        $this->assertStringContainsString('openstreetmap.org/?mlat=33.5', $text);
        $this->assertStringContainsString('ملاحظة للمندوب: الجرس لا يعمل', $text);
    }

    public function test_address_validation_governorate_area_and_map_bounds(): void
    {
        $user = $this->makeCustomer();

        $this->actingAs($user)->postJson('/orders', ['city_code' => 'paris', 'area' => 'x', 'street_address' => 'y', 'items' => $this->item()])
            ->assertStatus(422)->assertJsonValidationErrors('city_code');
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'street_address' => 'y', 'items' => $this->item()])
            ->assertStatus(422)->assertJsonValidationErrors('area');
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'x', 'street_address' => 'y', 'latitude' => 48.85, 'longitude' => 2.35, 'items' => $this->item()])
            ->assertStatus(422)->assertJsonValidationErrors(['latitude', 'longitude']);
        $this->actingAs($user)->postJson('/orders', ['city_code' => 'damascus', 'area' => 'x', 'street_address' => 'y', 'latitude' => 33.5, 'items' => $this->item()])
            ->assertStatus(422)->assertJsonValidationErrors('longitude');

        $this->assertSame(0, Order::count());
    }

    public function test_saved_address_is_used_without_retyping(): void
    {
        $user = $this->makeCustomer();
        $this->actingAs($user)->post('/account/addresses', [
            'label' => 'المنزل', 'city_code' => 'homs', 'area' => 'الوعر', 'street_address' => 'شارع 1', 'latitude' => 34.74, 'longitude' => 36.69,
        ]);
        $address = Address::where('user_id', $user->id)->sole();

        $id = $this->actingAs($user)->postJson('/orders', ['address_id' => $address->id, 'items' => $this->item()])->assertCreated()->json('order.id');

        $this->assertSame($address->id, Order::find($id)->address_id);
        $this->assertSame(1, Address::where('user_id', $user->id)->count());
    }

    public function test_cart_receives_saved_addresses_with_governorate(): void
    {
        $user = $this->makeCustomer();
        $user->addresses()->create(['label' => 'قديم', 'city' => 'مكان ما', 'street_address' => 'x', 'is_default' => false]);
        $user->addresses()->create(['label' => 'المنزل', 'city' => 'دمشق', 'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x', 'is_default' => true]);

        $html = $this->actingAs($user)->get('/honey-types')->assertOk()->getContent();
        preg_match('/window\.HONEY_CART_CONFIG = (\{.*?\});\n/s', $html, $m);
        $config = json_decode($m[1], true);

        // العنوان القديم بدون محافظة من القائمة لا يُعرض للاختيار المباشر
        $this->assertCount(1, $config['user']['addresses']);
        $this->assertSame('damascus', $config['user']['addresses'][0]['cityCode']);
        $this->assertSame('Damascus', $config['user']['addresses'][0]['cityEn']);
    }

    public function test_registration_with_optional_address_creates_default_address(): void
    {
        $this->post('/access/register', [
            'first_name' => 'ليلى', 'last_name' => 'الأحمد', 'email' => 'with-address@test.local', 'phone' => '0966666666',
            'account_category' => 'customer', 'password' => 'secret-pass-1', 'password_confirmation' => 'secret-pass-1',
            'address_city_code' => 'latakia', 'address_area' => 'الزراعة', 'address_street_address' => 'شارع 8 آذار',
            'address_latitude' => 35.53, 'address_longitude' => 35.79,
        ])->assertRedirect('/');

        $address = User::where('email', 'with-address@test.local')->sole()->addresses()->sole();
        $this->assertTrue($address->is_default);
        $this->assertSame('latakia', $address->city_code);
        $this->assertSame('اللاذقية', $address->city);
        $this->assertNotNull($address->latitude);
    }

    public function test_registration_without_address_and_incomplete_address(): void
    {
        $base = [
            'first_name' => 'سامي', 'last_name' => 'خليل', 'email' => 'no-address@test.local', 'phone' => '0977777777',
            'account_category' => 'customer', 'password' => 'secret-pass-1', 'password_confirmation' => 'secret-pass-1',
        ];

        $this->post('/access/register', $base + ['address_city_code' => 'homs'])->assertSessionHasErrors(['address_area', 'address_street_address']);
        $this->assertGuest();

        $this->post('/access/register', $base)->assertRedirect('/');
        $this->assertSame(0, User::where('email', 'no-address@test.local')->sole()->addresses()->count());
    }

    public function test_order_status_events_are_recorded_and_shown_as_tracking(): void
    {
        $order = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 1]);
        $this->assertSame(['pending'], OrderStatusEvent::where('order_id', $order->id)->pluck('status')->all());

        $this->actingAs($user)->get('/account/orders')
            ->assertSee('استلمنا طلبك وهو قيد المراجعة')
            ->assertSee(now(config('store.timezone'))->format('m/d'));

        // تغيير الحالة (لاحقاً من الداشبورد) يظهر للزبون بوقته
        $order->update(['order_status' => 'out_for_delivery']);
        OrderStatusEvent::create(['order_id' => $order->id, 'status' => 'out_for_delivery']);
        $this->actingAs($user)->get('/account/orders')->assertSee('المندوب في الطريق إليك');
    }

    public function test_cancel_records_event(): void
    {
        $order = $this->placeOrder($user = $this->makeCustomer(), ['HONEY-05-500' => 1]);
        $this->actingAs($user)->post("/account/orders/{$order->id}/cancel");

        $this->assertSame(['pending', 'cancelled'], OrderStatusEvent::where('order_id', $order->id)->orderBy('id')->pluck('status')->all());
    }

    public function test_orders_page_shows_map_for_pinned_address(): void
    {
        $user = $this->makeCustomer();
        $this->actingAs($user)->postJson('/orders', [
            'city_code' => 'damascus', 'area' => 'المزة', 'street_address' => 'x', 'latitude' => 33.5, 'longitude' => 36.25, 'items' => $this->item(),
        ])->assertCreated();

        $this->actingAs($user)->get('/account/orders')->assertSee('orderMap(33.5, 36.25)', false);
    }

    public function test_use_my_location_button_is_offered_wherever_an_address_is_entered(): void
    {
        // التسجيل (عنوان اختياري)، عناويني، والسلة (تُضمَّن في كل الصفحات)
        $this->get('/access?mode=register')->assertOk()->assertSee('data-gps-button', false)->assertSeeText('استخدم موقعي الحالي');

        $user = $this->makeCustomer();
        $this->actingAs($user)->get('/account/addresses')->assertOk()->assertSee('data-gps-button', false);
        $this->actingAs($user)->get('/honey-types')->assertOk()
            ->assertSee('function addressPicker', false)
            ->assertSee('useMyLocation()', false)
            ->assertSee('window.HONEY_CITY_ALIASES', false);
    }
}
