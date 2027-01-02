<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * دخول تطبيق الموبايل بالتوكن (Sanctum): نفس الحسابات ونفس رسائل الموقع.
 */
class AuthController extends Controller
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly AccountService $accounts,
    ) {
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email'       => ['required', 'email'],
            'password'    => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], [
            'email.required'    => __('يرجى إدخال البريد الإلكتروني.'),
            'email.email'       => __('صيغة البريد الإلكتروني غير صحيحة.'),
            'password.required' => __('يرجى إدخال كلمة المرور.'),
        ]);

        $user = $this->auth->verifyCredentials($credentials['email'], $credentials['password']);

        if (! $user) {
            return response()->json(['message' => __('البريد الإلكتروني أو كلمة المرور غير صحيحة.')], 401);
        }

        if (! $user->is_active) {
            return response()->json(['message' => __('هذا الحساب غير مفعّل حالياً. يرجى التواصل مع الإدارة.')], 403);
        }

        $token = $user->createToken($credentials['device_name'] ?? 'mobile-app')->plainTextToken;

        return response()->json([
            'message'   => __('تم تسجيل الدخول بنجاح.'),
            'token'     => $token,
            'tokenType' => 'Bearer',
            'user'      => $this->userView($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user'      => $this->userView($user),
            'addresses' => $this->accounts->addresses($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => __('تم تسجيل الخروج.')]);
    }

    private function userView($user): array
    {
        $summary = $this->accounts->summary($user);

        return [
            'id'            => $user->id,
            'firstName'     => $summary['firstName'],
            'lastName'      => $summary['lastName'],
            'fullName'      => $summary['fullName'],
            'email'         => $summary['email'],
            'phone'         => $summary['phone'],
            'emailVerified' => $user->email_verified_at !== null,
            // null للزبون العادي؛ للصيدلي/التاجر: النوع والحالة ونسبة الحسم
            'business'      => $this->accounts->businessStatus($user),
            'ordersCount'   => $summary['ordersCount'],
        ];
    }
}
