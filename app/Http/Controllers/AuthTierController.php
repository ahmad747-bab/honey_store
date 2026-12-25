<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\AuthService;
use App\Support\AddressRules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

/**
 * الدخول وإنشاء الحساب. "من هو المستخدم" يقرره AuthService، والجلسة تُدار هنا.
 */
class AuthTierController extends Controller
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly AccountService $account,
    ) {
    }

    public function showAccessForm(Request $request)
    {
        // ?return=/honey-types : العودة لنفس الصفحة بعد الدخول (مسار داخلي فقط لمنع التحويل لمواقع خارجية)
        $return = (string) $request->query('return', '');
        if ($return !== '' && str_starts_with($return, '/') && ! str_starts_with($return, '//') && ! str_contains($return, '\\')) {
            $request->session()->put('url.intended', url($return));
        }

        return view('auth.access');
    }

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required'    => __('يرجى إدخال البريد الإلكتروني.'),
            'email.email'       => __('صيغة البريد الإلكتروني غير صحيحة.'),
            'password.required' => __('يرجى إدخال كلمة المرور.'),
        ]);

        $user = $this->auth->verifyCredentials($credentials['email'], $credentials['password']);

        if (! $user) {
            return back()->withErrors([
                'email' => __('البريد الإلكتروني أو كلمة المرور غير صحيحة.'),
            ])->onlyInput('email');
        }

        if (! $user->is_active) {
            return back()->withErrors([
                'email' => __('هذا الحساب غير مفعّل حالياً. يرجى التواصل مع الإدارة.'),
            ])->onlyInput('email');
        }

        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();

        // عند تفعيل رموز التحقق: الحساب غير المؤكد يُوجَّه لإدخال الرمز (ثم يعود لصفحته)
        if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
            return redirect()->route('verification.notice');
        }

        // الأدمن يصل مباشرة إلى لوحة الإدارة، إلا إذا كان طالباً صفحة محددة
        if ($user->isAdmin() && in_array($request->session()->get('url.intended'), [null, url('/')], true)) {
            $request->session()->forget('url.intended');

            return redirect()->route('admin.home');
        }

        return redirect()->intended('/')->with('status', __('تم تسجيل الدخول بنجاح.'));
    }

    public function register(Request $request)
    {
        // العنوان في التسجيل اختياري: إن اختيرت المحافظة تصبح المنطقة والشارع مطلوبين
        $addressRules = AddressRules::rules('address_', 'nullable');
        $addressRules['address_area'][0] = 'required_with:address_city_code';
        $addressRules['address_street_address'][0] = 'required_with:address_city_code';

        // النموذج يرسل حقول كل الأنواع معاً (المخفية أيضاً)، فالمطلوب هو حقل النوع المختار فقط
        $needs = fn (string $role) => Rule::requiredIf($request->input('account_category') === 'business' && $request->input('business_role') === $role);

        $validated = $request->validate(array_merge([
            'first_name'       => ['required', 'string', 'max:100'],
            'last_name'        => ['required', 'string', 'max:100'],
            'email'            => ['required', 'email', 'max:150'],
            // الواجهة تفرض صيغة 09xxxxxxxx
            'phone'            => ['required', 'string', 'regex:/^09\d{8}$/'],
            'account_category' => ['required', Rule::in(['customer', 'business'])],
            'business_role'    => ['nullable', 'required_if:account_category,business', Rule::in(['merchant', 'pharmacist', 'other_business'])],
            'business_name'    => ['nullable', 'required_if:account_category,business', 'string', 'max:150'],
            'commercial_register'  => ['nullable', $needs('merchant'), 'string', 'min:3', 'max:60'],
            'syndicate_id'         => ['nullable', $needs('pharmacist'), 'string', 'min:3', 'max:60'],
            'other_activity'       => ['nullable', $needs('other_business'), 'string', 'max:150'],
            'other_reference_code' => ['nullable', 'string', 'max:60'],
            'password'         => ['required', 'string', 'min:8', 'confirmed'],
        ], $addressRules), array_merge([
            'first_name.required'       => __('الاسم الأول مطلوب.'),
            'last_name.required'        => __('الكنية / الاسم الأخير مطلوب.'),
            'email.required'            => __('البريد الإلكتروني مطلوب.'),
            'email.email'               => __('يرجى إدخال بريد إلكتروني صحيح.'),
            'phone.required'            => __('رقم الهاتف مطلوب.'),
            'phone.regex'               => __('رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.'),
            'business_role.required_if' => __('يرجى اختيار نوع النشاط التجاري.'),
            'business_name.required_if' => __('يرجى إدخال اسم النشاط أو الصيدلية.'),
            'commercial_register.required' => __('يرجى إدخال رقم السجل التجاري.'),
            'commercial_register.min'      => __('رقم السجل التجاري قصير جداً.'),
            'syndicate_id.required'        => __('يرجى إدخال رقم القيد في نقابة الصيادلة.'),
            'syndicate_id.min'             => __('رقم القيد في النقابة قصير جداً.'),
            'other_activity.required'      => __('يرجى كتابة نوع النشاط.'),
            'password.required'         => __('كلمة المرور مطلوبة.'),
            'password.min'              => __('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'),
            'password.confirmed'        => __('تأكيد كلمة المرور غير متطابق.'),
        ], AddressRules::messages('address_')));

        // البريد المسجّل مسبقاً يُرفض داخل الخدمة (ValidationException على حقل email)
        $user = $this->auth->register($validated);

        // العنوان الاختياري يصبح العنوان الافتراضي، فيظهر جاهزاً في أول طلب
        if (! empty($validated['address_city_code'])) {
            $this->account->addAddress($user, AddressRules::extract($validated, 'address_') + [
                'label'      => __('المنزل'),
                'is_default' => true,
            ]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        if (config('store.auth_codes.enabled')) {
            return redirect()->route('verification.notice');
        }

        return redirect()->intended('/')->with('status', __('تم إنشاء الحساب وتسجيل الدخول بنجاح.'));
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('auth.access');
    }
}
