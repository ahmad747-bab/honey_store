<?php

namespace App\Http\Controllers;

use App\Services\AuthCodeService;
use App\Services\Store\Contracts\AuthService;
use App\Services\Store\Contracts\VerificationCodes;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

/**
 * تأكيد البريد برمز تحقق + استعادة كلمة المرور برمز.
 * نفس خطوات API تطبيق HoneyFlow حتى لا تتغير الواجهات بعد الربط.
 */
class AuthCodeController extends Controller
{
    public function __construct(
        private readonly VerificationCodes $codes,
        private readonly AuthService $auth,
    ) {
    }

    // ───────────────────────── تأكيد البريد الإلكتروني ─────────────────────────

    public function showVerify(Request $request)
    {
        $user = $request->user();
        if ($user->email_verified_at) {
            return redirect()->intended('/');
        }

        // إصدار رمز تلقائياً عند أول زيارة (أو بعد انتهاء صلاحية السابق)
        $devCode = session('dev_code');
        if (! $this->codes->hasActiveCode($user->email, AuthCodeService::PURPOSE_VERIFY)
            && $this->codes->secondsUntilResend($user->email, AuthCodeService::PURPOSE_VERIFY) === 0) {
            $devCode = $this->codes->issue($user->email, AuthCodeService::PURPOSE_VERIFY)['dev_code'];
        }

        return view('auth.verify-email', [
            'maskedEmail'   => AuthCodeService::maskEmail($user->email),
            'devCode'       => $devCode,
            'resendSeconds' => $this->codes->secondsUntilResend($user->email, AuthCodeService::PURPOSE_VERIFY),
        ]);
    }

    public function verify(Request $request)
    {
        $request->validate(['code' => ['required', 'string', 'regex:/^\d{6}$/']], [
            'code.required' => __('يرجى إدخال رمز التحقق.'),
            'code.regex'    => __('رمز التحقق يتكون من 6 أرقام.'),
        ]);

        $user = $request->user();
        $result = $this->codes->verify($user->email, AuthCodeService::PURPOSE_VERIFY, $request->input('code'));

        if ($result !== AuthCodeService::OK) {
            return back()->withErrors(['code' => $this->codeError($result)]);
        }

        $this->auth->markEmailVerified($user);

        return redirect()->intended('/')->with('flash', [
            'ar' => 'تم تأكيد بريدك الإلكتروني بنجاح.',
            'en' => 'Your email has been verified.',
        ]);
    }

    public function resendVerify(Request $request)
    {
        $user = $request->user();
        if ($user->email_verified_at) {
            return redirect()->intended('/');
        }

        $wait = $this->codes->secondsUntilResend($user->email, AuthCodeService::PURPOSE_VERIFY);
        if ($wait > 0) {
            return back()->withErrors(['code' => __('يرجى الانتظار :seconds ثانية قبل طلب رمز جديد.', ['seconds' => $wait])]);
        }

        $issued = $this->codes->issue($user->email, AuthCodeService::PURPOSE_VERIFY);

        return back()->with('dev_code', $issued['dev_code'])->with('flash', [
            'ar' => 'أرسلنا رمزاً جديداً إلى بريدك.',
            'en' => 'A new code has been sent to your email.',
        ]);
    }

    // ───────────────────────── نسيت كلمة المرور ─────────────────────────

    public function showForgot()
    {
        return view('auth.forgot-password', ['open' => $this->codes->canDeliver(AuthCodeService::PURPOSE_RESET)]);
    }

    public function sendResetCode(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:150']], [
            'email.required' => __('يرجى إدخال البريد الإلكتروني.'),
            'email.email'    => __('صيغة البريد الإلكتروني غير صحيحة.'),
        ]);

        if (! $this->codes->canDeliver(AuthCodeService::PURPOSE_RESET)) {
            return back()->withInput()->withErrors(['email' => __('استعادة كلمة المرور من هنا غير متاحة حالياً. راسلنا على واتساب لنساعدك.')]);
        }

        // نفس الجواب ونفس الانتظار سواء كان البريد مسجلاً أم لا، حتى لا يُعرف من خلالهما من لديه حساب
        $email = Str::lower(trim($data['email']));
        $wait = $this->codes->secondsUntilResend($email, AuthCodeService::PURPOSE_RESET);
        if ($wait > 0) {
            return back()->withInput()->withErrors(['email' => __('يرجى الانتظار :seconds ثانية قبل طلب رمز جديد.', ['seconds' => $wait])]);
        }
        $devCode = null;
        if ($this->auth->canResetPassword($email)) {
            $devCode = $this->codes->issue($email, AuthCodeService::PURPOSE_RESET)['dev_code'];
        } else {
            $this->codes->hold($email, AuthCodeService::PURPOSE_RESET);
        }

        $request->session()->put('reset_email', $email);

        return redirect()->route('password.reset')
            ->with('dev_code', $devCode)
            ->with('flash', [
                'ar' => 'إذا كان البريد مسجلاً لدينا، فقد أرسلنا إليه رمزاً من 6 أرقام.',
                'en' => 'If this email is registered, we have sent it a 6-digit code.',
            ]);
    }

    public function showReset(Request $request)
    {
        $email = (string) $request->session()->get('reset_email', '');

        return view('auth.reset-password', [
            'email'         => $email,
            'maskedEmail'   => $email ? AuthCodeService::maskEmail($email) : null,
            'devCode'       => session('dev_code'),
            'resendSeconds' => $email ? $this->codes->secondsUntilResend($email, AuthCodeService::PURPOSE_RESET) : 0,
        ]);
    }

    public function reset(Request $request)
    {
        $data = $request->validate([
            'email'    => ['required', 'email'],
            'code'     => ['required', 'string', 'regex:/^\d{6}$/'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)],
        ], [
            'email.required'     => __('يرجى إدخال البريد الإلكتروني.'),
            'code.required'      => __('يرجى إدخال رمز التحقق.'),
            'code.regex'         => __('رمز التحقق يتكون من 6 أرقام.'),
            'password.required'  => __('يرجى إدخال كلمة المرور الجديدة.'),
            'password.min'       => __('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'),
            'password.confirmed' => __('تأكيد كلمة المرور غير متطابق.'),
        ]);

        $email = Str::lower(trim($data['email']));
        $request->session()->put('reset_email', $email);

        $result = $this->codes->verify($email, AuthCodeService::PURPOSE_RESET, $data['code']);

        if ($result !== AuthCodeService::OK || ! $this->auth->resetPassword($email, $data['password'])) {
            return back()->withInput($request->only('email'))
                ->withErrors(['code' => $this->codeError($result === AuthCodeService::OK ? AuthCodeService::INVALID : $result)]);
        }

        $request->session()->forget('reset_email');

        return redirect()->route('auth.access')->with('status', __('تم تغيير كلمة المرور بنجاح. سجّل دخولك بكلمة المرور الجديدة.'));
    }

    private function codeError(string $result): string
    {
        return match ($result) {
            AuthCodeService::EXPIRED  => __('انتهت صلاحية الرمز أو لم يُطلب بعد. اطلب رمزاً جديداً.'),
            AuthCodeService::TOO_MANY => __('تجاوزت عدد المحاولات المسموح. اطلب رمزاً جديداً.'),
            default                   => __('رمز التحقق غير صحيح.'),
        };
    }
}
