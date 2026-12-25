<?php

namespace Tests\Feature;

use App\Models\BusinessProfile;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminBusiness;
use App\Services\MobileApp\AppNotifications;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: ملف التاجر/الصيدلي الكامل، القرار، ورد صاحب الحساب */
class AdminBusinessTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = $this->makeAdmin();
    }

    private function applicant(string $type = 'merchant', array $profile = []): BusinessProfile
    {
        $user = $this->makeBusiness($type, 'pending');
        $user->businessProfile->update($profile + ['reference_number' => 'SY-' . $user->id]);

        return $user->businessProfile->fresh();
    }

    private function decide(BusinessProfile $profile, string $decision, array $data = [])
    {
        $seen = app(AdminBusiness::class)->find($profile->id)['seen'];

        return $this->actingAs($this->admin)->from('/admin/business')->post("/admin/business/{$profile->id}/decide", $data + ['decision' => $decision, 'seen' => $seen]);
    }

    private function price(User $user): float
    {
        return $this->variant('HONEY-05-500')->priceFor($user->fresh(), 1);
    }

    private function noticeTypes(User $user): array
    {
        return collect(app(AppNotifications::class)->list($user, 'account', null, 20)['notifications'])->pluck('type')->all();
    }

    public function test_admin_only(): void
    {
        $profile = $this->applicant();
        $urls = ['/admin/business', "/admin/business/{$profile->id}/license"];
        auth()->logout();
        foreach ($urls as $url) {
            $this->get($url)->assertRedirect(route('auth.access'));
        }
        $this->actingAs($profile->user);
        foreach ($urls as $url) {
            $this->get($url)->assertForbidden();
        }
        $this->post("/admin/business/{$profile->id}/decide", ['decision' => 'approve', 'seen' => 'x', 'checked' => 1])->assertForbidden();
        $this->assertSame('pending', $profile->fresh()->approval_status);
    }

    public function test_file_shows_everything_needed_before_the_decision(): void
    {
        $profile = $this->applicant('pharmacist', ['reference_number' => 'SY-991', 'business_name' => 'صيدلية الياسمين']);
        $this->placeOrder($profile->user, ['HONEY-05-500' => 1]);

        $this->actingAs($this->admin)->get("/admin/business?account={$profile->id}")->assertOk()
            ->assertSee('صيدلية الياسمين')->assertSee('رقم القيد بالنقابة')->assertSee('SY-991')->assertSee($profile->user->phone)->assertSee($profile->user->email)
            ->assertSee('بياخد خصم 10%')->assertSee('طلب واحد بـ')->assertSee('ما رفع صورة الرخصة')->assertSee('اعتمد الحساب');
        $this->get('/admin/business?account=999999')->assertOk()->assertSee('هالحساب مو موجود');
    }

    public function test_approve_needs_the_review_tick_and_turns_prices_on(): void
    {
        $profile = $this->applicant();
        $before = $this->price($profile->user);

        $this->decide($profile, 'approve')->assertSessionHasErrors(['checked' => 'علّم إنك راجعت الملف قبل الموافقة.']);
        $this->assertSame($before, $this->price($profile->user));

        $this->decide($profile, 'approve', ['checked' => 1])->assertSessionHas('done');
        $fresh = $profile->fresh();
        $this->assertSame(['approved', $this->admin->id, 'business_customer'], [$fresh->approval_status, $fresh->approved_by, $fresh->user->role]);
        $this->assertNotNull($fresh->approved_at);
        $this->assertLessThan($before, $this->price($profile->user));
        $this->assertSame(['business_approved'], $this->noticeTypes($profile->user));

        // المعتمد: لا موافقة ثانية ولا رفض، فقط سحب مع سبب
        $this->decide($profile, 'approve', ['checked' => 1])->assertSessionHasErrors('business');
        $this->decide($profile, 'withdraw')->assertSessionHasErrors('note');
        $this->decide($profile, 'withdraw', ['note' => 'انتهت الرخصة'])->assertSessionHas('done');
        $this->assertSame($before, $this->price($profile->user));
        $this->assertSame(['approved', 'withdrawn'], array_column($profile->fresh()->reviews, 'decision'));
        $this->assertSame(['business_rejected'], $this->noticeTypes($profile->user));
    }

    public function test_sample_price_is_the_real_price_after_approval(): void
    {
        $profile = $this->applicant();
        $promised = app(AdminBusiness::class)->find($profile->id)['effect']['sample']['to'];
        $this->decide($profile, 'approve', ['checked' => 1]);
        $this->assertSame($promised, $this->variant('HONEY-05-500')->tradePriceFor($profile->user->fresh()));
    }

    public function test_reject_shows_the_reason_to_the_owner(): void
    {
        $profile = $this->applicant();
        $this->decide($profile, 'reject')->assertSessionHasErrors('reason');
        $this->decide($profile, 'reject', ['reason' => 'سبب من برا القائمة'])->assertSessionHasErrors('reason');
        $this->decide($profile, 'reject', ['reason' => 'حساب مكرر', 'note' => 'استعمل حسابك القديم'])->assertSessionHas('done');

        $this->assertSame('حساب مكرر. استعمل حسابك القديم', $profile->fresh()->review_note);
        $this->actingAs($profile->user->fresh())->get('/account')->assertOk()->assertSee('حساب مكرر. استعمل حسابك القديم')->assertSee('ملف حسابك التجاري');
    }

    public function test_ask_then_owner_replies_with_number_and_license(): void
    {
        $profile = $this->applicant('pharmacist', ['reference_number' => null]);
        $owner = $profile->user;
        $board = fn () => app(AdminBoard::class)->counts()['business'];
        $this->assertSame(1, $board());

        $this->decide($profile, 'ask')->assertSessionHasErrors('note');
        $this->decide($profile, 'ask', ['note' => 'ابعتلنا رقم القيد'])->assertSessionHas('done');
        $this->assertSame(0, $board());   // الدور عنده هلأ
        $this->assertSame(['pending' => 0, 'info' => 1], array_intersect_key(app(AdminBusiness::class)->counts(), ['pending' => 0, 'info' => 0]));
        $this->assertSame(['business_info'], $this->noticeTypes($owner));

        $this->actingAs($owner->fresh())->get('/account')->assertSee('ابعتلنا رقم القيد')->assertSee('محتاجين معلومة منك');
        $this->post('/account/business', ['reference_number' => ''])->assertSessionHasErrors('reference_number', null, 'business');
        $this->post('/account/business', ['reference_number' => '٧٧', 'license' => UploadedFile::fake()->create('x.exe', 5)])->assertSessionHasErrors('license', null, 'business');
        $this->post('/account/business', ['reference_number' => 'N-77', 'license' => UploadedFile::fake()->image('license.jpg'), 'message' => 'هي الرخصة'])->assertRedirect();

        $fresh = $profile->fresh();
        $this->assertSame(['pending', null, 'N-77', ['info', 'reply']], [$fresh->approval_status, $fresh->info_requested_at, $fresh->reference_number, array_column($fresh->reviews, 'decision')]);
        $this->assertSame(1, $board());
        Storage::disk('local')->assertExists($fresh->license_document_url);
        $this->actingAs($this->admin)->get("/admin/business/{$profile->id}/license")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get("/admin/business?account={$profile->id}")->assertSee('هي الرخصة')->assertSee('الرخصة مرفوعة');
    }

    /** الأدمن فاتح ملف قديم، وصاحبه بدّل رقمه قبل القرار بلحظة */
    public function test_decision_on_an_old_copy_is_refused(): void
    {
        $profile = $this->applicant();
        $seen = app(AdminBusiness::class)->find($profile->id)['seen'];
        $this->actingAs($profile->user)->post('/account/business', ['reference_number' => 'CHANGED']);

        $this->actingAs($this->admin)->post("/admin/business/{$profile->id}/decide", ['decision' => 'approve', 'seen' => $seen, 'checked' => 1])
            ->assertSessionHasErrors(['business' => 'الملف تغيّر قبل لحظة. راجعه من جديد وبعدها خود القرار.']);
        $this->assertSame('pending', $profile->fresh()->approval_status);
    }

    public function test_warnings_for_missing_and_repeated_numbers(): void
    {
        $first = $this->applicant('merchant', ['reference_number' => 'AB 12-34', 'business_name' => 'النحلة']);
        $second = $this->applicant('merchant', ['reference_number' => 'ab1234', 'business_name' => 'الخلية']);
        $none = $this->applicant('merchant', ['reference_number' => null, 'business_name' => 'بلا رقم']);
        $bad = fn (BusinessProfile $p) => implode(' ', array_column(array_filter(app(AdminBusiness::class)->find($p->id)['checks'], fn ($c) => $c['level'] === 'bad'), 'text'));

        $this->assertStringContainsString('النحلة', $bad($second));
        $this->assertStringContainsString('الخلية', $bad($first));
        $this->assertStringContainsString('ما كتب', $bad($none));
        $this->actingAs($this->admin)->get("/admin/business?account={$none->id}")->assertSee('موافق بلا رقم رسمي');
    }

    public function test_filters_and_search(): void
    {
        $wait = $this->applicant('merchant', ['business_name' => 'بيت العسل', 'reference_number' => '778899']);
        $done = $this->makeBusiness('pharmacist', 'approved')->businessProfile;
        $ids = fn (string $filter, string $q = '') => collect(app(AdminBusiness::class)->page($filter, $q)->items())->pluck('id')->all();

        $this->assertSame([$wait->id, $done->id], $ids('all'));
        $this->assertSame([$wait->id], $ids('pending'));
        $this->assertSame([$done->id], $ids('approved'));
        $this->assertSame([], $ids('rejected'));
        $this->assertSame([$wait->id], $ids('all', '٧٧٨٨'));
        $this->assertSame([$wait->id], $ids('all', 'بيت'));
        $this->assertSame([], $ids('all', '%'));
    }

    public function test_approved_owner_cannot_change_the_file_from_the_site(): void
    {
        $user = $this->makeBusiness('merchant', 'approved');
        $this->actingAs($user)->post('/account/business', ['reference_number' => 'X'])->assertNotFound();
        $this->actingAs($this->makeCustomer())->post('/account/business', ['reference_number' => 'X'])->assertNotFound();
        $this->actingAs($user)->get('/account')->assertDontSee('ملف حسابك التجاري');
    }

    public function test_address_keeps_its_first_arabic_letter(): void
    {
        $user = $this->makeBusiness('merchant', 'pending');
        $user->addresses()->create(['label' => 'المحل', 'city' => 'دمشق', 'city_code' => 'damascus', 'area' => 'باب توما', 'street_address' => 'قرب الساحة', 'phone' => '0933111222']);
        $this->assertSame('دمشق، باب توما، قرب الساحة', app(AdminBusiness::class)->find($user->businessProfile->id)['address']);
    }

    public function test_live_stamp_moves_when_the_owner_replies(): void
    {
        $profile = $this->applicant();
        $before = app(AdminBoard::class)->stamp();
        $this->actingAs($profile->user)->post('/account/business', ['reference_number' => 'NEW-1']);
        $this->assertNotSame($before, app(AdminBoard::class)->stamp());
    }
}
