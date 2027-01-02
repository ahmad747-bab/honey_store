<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\OrderService;
use App\Support\AddressRules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * صفحات "حسابي": المعلومات الشخصية، العناوين، وطلباتي.
 * البيانات من AccountService و OrderService، وكلها مقيّدة بالمستخدم المسجّل.
 */
class AccountController extends Controller
{
    public function __construct(
        private readonly AccountService $account,
        private readonly OrderService $orders,
    ) {
    }

    // ───────────────────────── المعلومات الشخصية ─────────────────────────

    public function profile(Request $request)
    {
        return view('account.profile', ['account' => $this->account->summary($request->user())]);
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name'  => ['required', 'string', 'max:100'],
            'phone'      => ['required', 'string', 'regex:/^09\d{8}$/'],
        ], [
            'first_name.required' => __('الاسم الأول مطلوب.'),
            'last_name.required'  => __('الكنية / الاسم الأخير مطلوب.'),
            'phone.required'      => __('رقم الهاتف مطلوب.'),
            'phone.regex'         => __('رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.'),
        ]);

        $this->account->updateProfile($request->user(), $data);

        return back()->with('flash', ['ar' => 'تم حفظ معلوماتك الشخصية.', 'en' => 'Your personal details were saved.']);
    }

    /** ملف الحساب التجاري: الرقم الرسمي والرخصة، ورد على رسالة المتجر */
    public function updateBusiness(Request $request)
    {
        $data = $request->validateWithBag('business', [
            'business_name'    => [Rule::requiredIf((bool) $request->user()->businessProfile?->isUnfinished()), 'nullable', 'string', 'min:2', 'max:150'],
            'reference_number' => ['required', 'string', 'max:60'],
            'license'          => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
            'message'          => ['nullable', 'string', 'max:500'],
        ], [
            'business_name.required'    => __('يرجى إدخال اسم النشاط أو الصيدلية.'),
            'reference_number.required' => __('الرقم الرسمي مطلوب لمراجعة حسابك.'),
            'license.mimes'             => __('ارفع الرخصة كملف PDF أو صورة JPG أو PNG.'),
            'license.max'               => __('حجم الملف أكبر من 10 ميغابايت.'),
            'license.uploaded'          => __('ما اكتمل رفع الملف. جرّب مرة ثانية بملف أصغر.'),
        ]);

        abort_unless($this->account->completeBusinessFile($request->user(), $data, $request->file('license')), 404);

        return redirect()->to(route('account.profile') . '#business')->with('flash', ['ar' => 'وصلتنا معلوماتك، ورح نراجعها ونرد عليك.', 'en' => 'We received your details and will review them.']);
    }

    public function updatePassword(Request $request)
    {
        $data = $request->validateWithBag('password', [
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'confirmed', Password::min(8), 'different:current_password'],
        ], [
            'current_password.required' => __('يرجى إدخال كلمة المرور الحالية.'),
            'password.required'         => __('يرجى إدخال كلمة المرور الجديدة.'),
            'password.min'              => __('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'),
            'password.confirmed'        => __('تأكيد كلمة المرور غير متطابق.'),
            'password.different'        => __('كلمة المرور الجديدة يجب أن تختلف عن الحالية.'),
        ]);

        if (! $this->account->changePassword($request->user(), $data['current_password'], $data['password'])) {
            return back()->withErrors(['current_password' => __('كلمة المرور الحالية غير صحيحة.')], 'password');
        }

        // هذا الجهاز يبقى داخلاً (ومعه «تذكرني» إن كانت مفعّلة)، وباقي الأجهزة تخرج
        Auth::login($request->user(), $request->hasCookie(Auth::guard('web')->getRecallerName()));

        return back()->with('flash', ['ar' => 'تم تغيير كلمة المرور، وتسجيل الخروج من الأجهزة الأخرى.', 'en' => 'Your password was changed and your other devices were signed out.']);
    }

    // ───────────────────────── العناوين ─────────────────────────

    public function addresses(Request $request)
    {
        return view('account.addresses', ['addresses' => $this->account->addresses($request->user())]);
    }

    public function storeAddress(Request $request)
    {
        $this->account->addAddress($request->user(), $this->validateAddress($request));

        return redirect()->route('account.addresses')->with('flash', ['ar' => 'تمت إضافة العنوان.', 'en' => 'Address added.']);
    }

    public function updateAddress(Request $request, int $address)
    {
        $data = $this->validateAddress($request);
        // 404 بدل 403 حتى لا يُعرف وجود عنوان لحساب آخر
        abort_unless($this->account->updateAddress($request->user(), $address, $data), 404);

        return redirect()->route('account.addresses')->with('flash', ['ar' => 'تم تعديل العنوان.', 'en' => 'Address updated.']);
    }

    public function makeDefaultAddress(Request $request, int $address)
    {
        abort_unless($this->account->setDefaultAddress($request->user(), $address), 404);

        return back()->with('flash', ['ar' => 'أصبح هذا عنوانك الافتراضي.', 'en' => 'This is now your default address.']);
    }

    public function destroyAddress(Request $request, int $address)
    {
        abort_if($this->account->deleteAddress($request->user(), $address) === AccountService::NOT_FOUND, 404);

        return back()->with('flash', ['ar' => 'تم حذف العنوان.', 'en' => 'Address deleted.']);
    }

    // ───────────────────────── طلباتي ─────────────────────────

    public function orders(Request $request)
    {
        return view('account.orders', ['orders' => $this->orders->forUser($request->user())]);
    }

    public function cancelOrder(Request $request, int $order)
    {
        $result = $this->orders->cancel($request->user(), $order);
        abort_if($result === OrderService::NOT_FOUND, 404);
        // كان مدفوعاً: نقول له إن المبلغ سيعود
        $note = $result === OrderService::CANCELLED ? $this->orders->find($request->user(), $order)['paymentNote'] : null;

        // من المساعد (fetch): نفس القواعد، برد JSON
        if ($request->expectsJson()) {
            return $result === OrderService::NOT_CANCELLABLE
                ? response()->json(['status' => 'not_cancellable', 'message' => __('لا يمكن إلغاء هذا الطلب لأنه لم يعد قيد المراجعة. تواصل معنا عبر واتساب.')], 409)
                : response()->json(['status' => 'cancelled', 'message' => trim(__('تم إلغاء الطلب #:id.', ['id' => $order]) . ' ' . ($note[app()->getLocale() === 'en' ? 'en' : 'ar'] ?? ''))]);
        }

        if ($result === OrderService::NOT_CANCELLABLE) {
            return back()->with('flash_error', [
                'ar' => 'لا يمكن إلغاء هذا الطلب لأنه لم يعد قيد المراجعة. تواصل معنا عبر واتساب.',
                'en' => 'This order can no longer be cancelled. Please contact us on WhatsApp.',
            ]);
        }

        return back()->with('flash', ['ar' => trim("تم إلغاء الطلب #{$order}. " . ($note['ar'] ?? '')), 'en' => trim("Order #{$order} was cancelled. " . ($note['en'] ?? ''))]);
    }

    // ───────────────────────── مساعدات ─────────────────────────

    private function validateAddress(Request $request): array
    {
        $data = $request->validate(array_merge([
            'label'      => ['required', 'string', 'max:50'],
            'is_default' => ['nullable', 'boolean'],
        ], AddressRules::rules()), array_merge([
            'label.required' => __('يرجى إدخال اسم للعنوان (مثل: المنزل).'),
        ], AddressRules::messages()));

        $data['is_default'] = $request->boolean('is_default');

        return $data;
    }
}
