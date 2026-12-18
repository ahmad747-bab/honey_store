<?php

namespace App\Http\Controllers;

use App\Services\Store\Contracts\AuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

/**
 * الدخول وإنشاء الحساب. "من هو المستخدم" يقرره AuthService، والجلسة تُدار هنا.
 */
class AuthTierController extends Controller
{
    public function __construct(private readonly AuthService $auth)
    {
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
            'email.required'    => 'يرجى إدخال البريد الإلكتروني.',
            'email.email'       => 'صيغة البريد الإلكتروني غير صحيحة.',
            'password.required' => 'يرجى إدخال كلمة المرور.',
        ]);

        $user = $this->auth->verifyCredentials($credentials['email'], $credentials['password']);

        if (! $user) {
            return back()->withErrors([
                'email' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
            ])->onlyInput('email');
        }

        if (! $user->is_active) {
            return back()->withErrors([
                'email' => 'هذا الحساب غير مفعّل حالياً. يرجى التواصل مع الإدارة.',
            ])->onlyInput('email');
        }

        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();

        // عند تفعيل رموز التحقق: الحساب غير المؤكد يُوجَّه لإدخال الرمز (ثم يعود لصفحته)
        if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
            return redirect()->route('verification.notice');
        }

        return redirect()->intended('/')->with('status', 'تم تسجيل الدخول بنجاح.');
    }

    public function register(Request $request)
    {
        $validated = $request->validate([
            'first_name'       => ['required', 'string', 'max:100'],
            'last_name'        => ['required', 'string', 'max:100'],
            'email'            => ['required', 'email', 'max:150'],
            // الواجهة تفرض صيغة 09xxxxxxxx
            'phone'            => ['required', 'string', 'regex:/^09\d{8}$/'],
            'account_category' => ['required', Rule::in(['customer', 'business'])],
            'business_role'    => ['nullable', 'required_if:account_category,business', Rule::in(['merchant', 'pharmacist', 'other_business'])],
            'business_name'    => ['nullable', 'required_if:account_category,business', 'string', 'max:150'],
            'password'         => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'first_name.required'       => 'الاسم الأول مطلوب.',
            'last_name.required'        => 'الكنية / الاسم الأخير مطلوب.',
            'email.required'            => 'البريد الإلكتروني مطلوب.',
            'email.email'               => 'يرجى إدخال بريد إلكتروني صحيح.',
            'phone.required'            => 'رقم الهاتف مطلوب.',
            'phone.regex'               => 'رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.',
            'business_role.required_if' => 'يرجى اختيار نوع النشاط التجاري.',
            'business_name.required_if' => 'يرجى إدخال اسم النشاط أو الصيدلية.',
            'password.required'         => 'كلمة المرور مطلوبة.',
            'password.min'              => 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
            'password.confirmed'        => 'تأكيد كلمة المرور غير متطابق.',
        ]);

        // البريد المسجّل مسبقاً يُرفض داخل الخدمة (ValidationException على حقل email)
        $user = $this->auth->register($validated);

        Auth::login($user);
        $request->session()->regenerate();

        if (config('store.auth_codes.enabled')) {
            return redirect()->route('verification.notice');
        }

        return redirect()->intended('/')->with('status', 'تم إنشاء الحساب وتسجيل الدخول بنجاح.');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('auth.access');
    }
}
