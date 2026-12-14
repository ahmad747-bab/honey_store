<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AuthTierController extends Controller
{
    public function showAccessForm()
    {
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
            'phone'            => ['nullable', 'string', 'max:30'],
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

        // تحديد slug الشريحة المطلوبة في customer_tiers
        $tierSlugCandidates = match ($businessRole) {
            'pharmacist'     => ['pharmacist', 'merchant', 'customer'],
            'merchant'       => ['merchant', 'customer'],
            'other_business' => ['other_business', 'merchant', 'customer'],
            default          => ['customer'],
        };

        $tier = null;
        foreach ($tierSlugCandidates as $slug) {
            $found = DB::table('customer_tiers')->where('slug', $slug)->first();
            if ($found) {
                $tier = $found;
                break;
            }
        }

        if (! $tier) {
            $tier = DB::table('customer_tiers')->first();
        }

        $user = DB::transaction(function () use ($validated, $isBusiness, $dbRole, $businessRole, $tier) {
            $newUser = new User();
            $newUser->timestamps = false; // لأن جدول users يعتمد created_at فقط بدون updated_at
            $newUser->tier_id    = $tier ? $tier->id : null;
            $newUser->first_name = $validated['first_name'];
            $newUser->last_name  = $validated['last_name'];
            $newUser->email      = $validated['email'];
            $newUser->phone      = $validated['phone'] ?? null;
            $newUser->password   = Hash::make($validated['password']);
            $newUser->role       = $dbRole;
            $newUser->is_active  = true;
            $newUser->created_at = now();
            $newUser->save();

            if ($isBusiness) {
                DB::table('business_profiles')->insert([
                    'user_id'              => $newUser->id,
                    'business_type'        => $businessRole,
                    'business_name'        => $validated['business_name'],
                    'license_document_url' => null,
                    'approval_status'      => 'pending',
                    'approved_by'          => null,
                    'approved_at'          => null,
                    'created_at'           => now(),
                ]);
            }

            return $newUser;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return redirect('/')->with('status', 'تم إنشاء الحساب وتسجيل الدخول بنجاح.');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('auth.access');
    }
}