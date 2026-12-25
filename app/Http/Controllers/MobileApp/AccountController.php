<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppAccount;
use App\Services\MobileApp\AppError;
use App\Services\MobileApp\AppId;
use App\Services\MobileApp\AppPassword;
use App\Services\MobileApp\AppSignup;
use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/** الدخول والحساب والعناوين لتطبيق HoneyFlow (نفس حسابات الموقع) */
class AccountController extends Controller
{
    public function __construct(private readonly AppAccount $account)
    {
    }

    public function login(Request $request, AuthService $auth): JsonResponse
    {
        $user = $auth->verifyCredentials(trim((string) $request->input('identifier')), (string) $request->input('password'));
        if (! $user) {
            throw new AppError('INVALID_CREDENTIALS', 401);
        }
        if (! $user->is_active) {
            throw new AppError('ACCOUNT_SUSPENDED', 403);
        }

        return response()->json(['user' => $this->account->publicUser($user), 'session' => $this->account->newSession($user)]);
    }

    public function register(Request $request, AppSignup $signup): JsonResponse
    {
        $type = $request->input('accountType');
        if (! in_array($type, ['customer', 'merchant', 'pharmacist'], true)) {
            throw new AppError('FORBIDDEN', 403);
        }

        $data = ['accountType' => $type, 'phone' => $this->account->local((string) $request->input('phone'))] + $request->only('fullName', 'email', 'password');
        $check = Validator::make($data, [
            'fullName' => ['required', 'string', 'min:2', 'max:160'],
            'email'    => ['required', 'string', 'email', 'max:150'],
            'phone'    => ['required', 'regex:/^09\d{8}$/'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
        ]);
        if ($check->fails()) {
            throw new AppError(match ($check->errors()->keys()[0]) {
                'fullName' => 'INVALID_FULL_NAME',
                'email'    => 'INVALID_EMAIL',
                'phone'    => 'INVALID_PHONE',
                default    => 'INVALID_PASSWORD',
            }, 400);
        }

        $user = $signup->register($data);
        $this->account->rememberCity($user, trim((string) $request->input('city')));

        $needsCode = $signup->needsCode();

        return response()->json([
            'user'         => $this->account->publicUser($user),
            'session'      => $needsCode ? null : $this->account->newSession($user),
            'verification' => $needsCode ? $signup->sendCode($user->email) : null,
        ], 201);
    }

    public function resendCode(Request $request, AppSignup $signup, AppPassword $password): JsonResponse
    {
        $contact = (string) $request->input('contact');
        $sent = $request->input('purpose') === 'registration' ? $signup->sendCode($contact) : $password->sendCode($contact);

        return response()->json(['message' => __('إذا كان هناك تسجيل بانتظار التأكيد فقد أُرسل رمز جديد.'), 'verification' => $sent], 202);
    }

    public function verifyCode(Request $request, AppSignup $signup, AppPassword $password): JsonResponse
    {
        if ($request->input('purpose') === 'password_reset') {
            return response()->json([
                'purpose'    => 'password_reset',
                'user'       => null,
                'session'    => null,
                'resetToken' => $password->confirm((string) $request->input('contact'), (string) $request->input('code')),
            ]);
        }
        $user = $signup->confirm((string) $request->input('contact'), (string) $request->input('code'));

        return response()->json([
            'purpose'    => 'registration',
            'user'       => $this->account->publicUser($user),
            'session'    => $this->account->newSession($user),
            'resetToken' => null,
        ]);
    }

    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->noContent();
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->account->publicUser($request->user())]);
    }

    public function requestPasswordReset(Request $request, AppPassword $password): JsonResponse
    {
        return response()->json([
            'message'      => __('إذا كان الحساب موجوداً فقد أُرسل رمز الاستعادة.'),
            'verification' => $password->sendCode((string) $request->input('contact')),
        ], 202);
    }

    public function completePasswordReset(Request $request, AppPassword $password): JsonResponse
    {
        $password->complete((string) $request->input('resetToken'), (string) $request->input('password'));

        return response()->json(['success' => true, 'message' => __('تم تغيير كلمة المرور.')]);
    }

    public function changePassword(Request $request, AppPassword $password): JsonResponse
    {
        $password->change($request->user(), (string) $request->input('currentPassword'), (string) $request->input('newPassword'));

        return response()->json(['success' => true, 'message' => __('تم تغيير كلمة المرور.')]);
    }

    public function account(Request $request): JsonResponse
    {
        return response()->json($this->account->data($request->user()));
    }

    public function updateAccount(Request $request): JsonResponse
    {
        $data = $request->validate([
            'fullName'                           => ['sometimes', 'string', 'min:2', 'max:160'],
            'phone'                              => ['sometimes', 'string', 'max:25'],
            'currentPassword'                    => ['nullable', 'string', 'max:128'],
            'city'                               => ['sometimes', Rule::in(array_keys(config('store.cities')))],
            'preferences'                        => ['sometimes', 'array'],
            'preferences.inAppNotifications'     => ['required_with:preferences', 'boolean'],
            'preferences.emailNotifications'     => ['required_with:preferences', 'boolean'],
            'preferences.notificationCategories' => ['required_with:preferences', 'array:orders,delivery,account,offers'],
            'preferences.notificationCategories.*' => ['boolean'],
            'appPreferences'                     => ['sometimes', 'array'],
            'appPreferences.locale'              => ['required_with:appPreferences', 'in:ar,en'],
            'appPreferences.theme'               => ['required_with:appPreferences', 'in:system,light,dark'],
            'appPreferences.automaticDirection'  => ['required_with:appPreferences', 'boolean'],
            'appPreferences.layoutDirection'     => ['required_with:appPreferences', 'in:rtl,ltr'],
        ]);

        return response()->json($this->account->update($request->user(), $data));
    }

    public function addresses(Request $request): JsonResponse
    {
        return response()->json(['addresses' => $this->account->addresses($request->user())]);
    }

    public function storeAddress(Request $request): JsonResponse
    {
        return response()->json($this->account->saveAddress($request->user(), $this->addressData($request, 'required')), 201);
    }

    public function updateAddress(Request $request, string $addressId): JsonResponse
    {
        return response()->json($this->account->saveAddress($request->user(), $this->addressData($request, 'sometimes'), AppId::decode($addressId)));
    }

    public function deleteAddress(Request $request, AccountService $accounts, string $addressId): Response
    {
        return match ($accounts->deleteAddress($request->user(), AppId::decode($addressId))) {
            AccountService::DELETED => response()->noContent(),
            default                 => throw new AppError('ADDRESS_NOT_FOUND', 404),
        };
    }

    private function addressData(Request $request, string $presence): array
    {
        return $request->validate([
            'cityCode'          => [$presence, 'string', Rule::in(array_keys(config('store.cities')))],
            'area'              => [$presence, 'string', 'max:160'],
            'street'            => [$presence, 'string', 'max:500'],
            'recipientName'     => ['nullable', 'string', 'max:160'],
            'phone'             => ['nullable', 'string', 'max:25'],
            'addressLabel'      => ['nullable', 'string', 'max:80'],
            'buildingApartment' => ['nullable', 'string', 'max:160'],
            'instructions'      => ['nullable', 'string', 'max:300'],
            'details'           => ['nullable', 'string', 'max:500'],
            'latitude'          => ['nullable', 'numeric', 'between:32,37.6', 'required_with:longitude'],
            'longitude'         => ['nullable', 'numeric', 'between:35.5,42.5', 'required_with:latitude'],
            'isDefault'         => ['nullable', 'boolean'],
        ]);
    }
}
