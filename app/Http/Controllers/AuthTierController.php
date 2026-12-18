<?php

namespace App\Http\Controllers;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AuthTierController extends Controller
{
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

        if (Auth::attempt($credentials, $request->boolean('remember'))) {
            $request->session()->regenerate();

            $user = Auth::user();
            if ($user && isset($user->is_active) && ! $user->is_active) {
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return back()->withErrors([
                    'email' => 'هذا الحساب غير مفعّل حالياً. يرجى التواصل مع الإدارة.',
                ])->onlyInput('email');
            }

            // عند تفعيل رموز التحقق: الحساب غير المؤكد يُوجَّه لإدخال الرمز (ثم يعود لصفحته)
            if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
                return redirect()->route('verification.notice');
            }

            return redirect()->intended('/')->with('status', 'تم تسجيل الدخول بنجاح.');
        }

        return back()->withErrors([
            'email' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        ])->onlyInput('email');
    }

    public function register(Request $request)
    {
        $validated = $request->validate([
            'first_name'       => ['required', 'string', 'max:100'],
            'last_name'        => ['required', 'string', 'max:100'],
            'email'            => ['required', 'email', 'max:150', 'unique:users,email'],
            // عمود users.phone إلزامي (NOT NULL)، والواجهة تفرض صيغة 09xxxxxxxx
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
            'email.unique'              => 'هذا البريد الإلكتروني مسجل مسبقاً.',
            'phone.required'            => 'رقم الهاتف مطلوب.',
            'phone.regex'               => 'رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.',
            'business_role.required_if' => 'يرجى اختيار نوع النشاط التجاري.',
            'business_name.required_if' => 'يرجى إدخال اسم النشاط أو الصيدلية.',
            'password.required'         => 'كلمة المرور مطلوبة.',
            'password.min'              => 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
            'password.confirmed'        => 'تأكيد كلمة المرور غير متطابق.',
        ]);

        $isBusiness   = $validated['account_category'] === 'business';
        $businessRole = $isBusiness ? $validated['business_role'] : null;

        // القيمة المطابقة لقيد users_role_check في جدول users
        $dbRole = $isBusiness ? 'business_customer' : 'retail_customer';

        // تحديد slug الشريحة في customer_tiers (القيم الفعلية: retail | pharmacist | merchant)
        $tierSlugCandidates = match ($businessRole) {
            'pharmacist'     => ['pharmacist', 'retail'],
            'merchant'       => ['merchant', 'retail'],
            'other_business' => ['merchant', 'retail'],
            default          => ['retail'],
        };

        $tier = null;
        foreach ($tierSlugCandidates as $slug) {
            $tier = CustomerTier::where('slug', $slug)->first();
            if ($tier) {
                break;
            }
        }

        // users.tier_id إلزامي، فنرجع لأول شريحة إن لم نجد المطلوبة
        $tier ??= CustomerTier::orderBy('id')->firstOrFail();

        $user = DB::transaction(function () use ($validated, $isBusiness, $dbRole, $businessRole, $tier) {
            $newUser = User::create([
                'tier_id'    => $tier->id,
                'first_name' => $validated['first_name'],
                'last_name'  => $validated['last_name'],
                'email'      => $validated['email'],
                'phone'      => $validated['phone'],
                'password'   => Hash::make($validated['password']),
                'role'       => $dbRole,
                'is_active'  => true,
            ]);

            if ($isBusiness) {
                BusinessProfile::create([
                    'user_id'              => $newUser->id,
                    'business_type'        => $businessRole,
                    'business_name'        => $validated['business_name'],
                    'license_document_url' => null,
                    'approval_status'      => 'pending',
                ]);
            }

            return $newUser;
        });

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