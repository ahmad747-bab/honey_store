<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Http\Request;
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
            'first_name.required' => 'الاسم الأول مطلوب.',
            'last_name.required'  => 'الكنية / الاسم الأخير مطلوب.',
            'phone.required'      => 'رقم الهاتف مطلوب.',
            'phone.regex'         => 'رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.',
        ]);

        $this->account->updateProfile($request->user(), $data);

        return back()->with('flash', ['ar' => 'تم حفظ معلوماتك الشخصية.', 'en' => 'Your personal details were saved.']);
    }

    public function updatePassword(Request $request)
    {
        $data = $request->validateWithBag('password', [
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'confirmed', Password::min(8), 'different:current_password'],
        ], [
            'current_password.required' => 'يرجى إدخال كلمة المرور الحالية.',
            'password.required'         => 'يرجى إدخال كلمة المرور الجديدة.',
            'password.min'              => 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
            'password.confirmed'        => 'تأكيد كلمة المرور غير متطابق.',
            'password.different'        => 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.',
        ]);

        if (! $this->account->changePassword($request->user(), $data['current_password'], $data['password'])) {
            return back()->withErrors(['current_password' => 'كلمة المرور الحالية غير صحيحة.'], 'password');
        }

        // إبقاء هذه الجلسة فعّالة بعد تغيير كلمة المرور
        $request->session()->regenerate();

        return back()->with('flash', ['ar' => 'تم تغيير كلمة المرور بنجاح.', 'en' => 'Your password was changed.']);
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
        $result = $this->account->deleteAddress($request->user(), $address);
        abort_if($result === AccountService::NOT_FOUND, 404);

        if ($result === AccountService::IN_USE) {
            return back()->with('flash_error', [
                'ar' => 'لا يمكن حذف عنوان مستخدم في طلبات سابقة. يمكنك تعديله أو إضافة عنوان جديد.',
                'en' => 'This address is used by past orders and cannot be deleted. You can edit it or add a new one.',
            ]);
        }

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

        if ($result === OrderService::NOT_CANCELLABLE) {
            return back()->with('flash_error', [
                'ar' => 'لا يمكن إلغاء هذا الطلب لأنه لم يعد قيد المراجعة. تواصل معنا عبر واتساب.',
                'en' => 'This order can no longer be cancelled. Please contact us on WhatsApp.',
            ]);
        }

        return back()->with('flash', ['ar' => "تم إلغاء الطلب #{$order}.", 'en' => "Order #{$order} was cancelled."]);
    }

    // ───────────────────────── مساعدات ─────────────────────────

    private function validateAddress(Request $request): array
    {
        $data = $request->validate([
            'label'          => ['required', 'string', 'max:50'],
            'city'           => ['required', 'string', 'max:100'],
            'street_address' => ['required', 'string', 'max:500'],
            'is_default'     => ['nullable', 'boolean'],
        ], [
            'label.required'          => 'يرجى إدخال اسم للعنوان (مثل: المنزل).',
            'city.required'           => 'يرجى إدخال المدينة.',
            'street_address.required' => 'يرجى إدخال العنوان بالتفصيل.',
        ]);

        $data['is_default'] = $request->boolean('is_default');

        return $data;
    }
}
