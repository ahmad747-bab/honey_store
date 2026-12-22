<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppAccount;
use App\Services\MobileApp\AppError;
use App\Services\MobileApp\AppId;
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
        // الصيدلي والتاجر يسجّلون من الموقع (طلبهم يحتاج موافقة)
        if ($request->input('accountType') !== 'customer') {
            throw new AppError('FORBIDDEN', 403);
        }

        $data = ['phone' => $this->account->local((string) $request->input('phone'))] + $request->only('fullName', 'email', 'password');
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

        return response()->json(['user' => $this->account->publicUser($user), 'verification' => $signup->sendCode($user->email)], 201);
    }

    public function resendCode(Request $request, AppSignup $signup): JsonResponse
    {
        $sent = $request->input('purpose') === 'registration' ? $signup->sendCode((string) $request->input('contact')) : null;

        return response()->json(['message' => __('إذا كان هناك تسجيل بانتظار التأكيد فقد أُرسل رمز جديد.'), 'verification' => $sent], 202);
    }

    public function verifyCode(Request $request, AppSignup $signup): JsonResponse
    {
        if ($request->input('purpose') !== 'registration') {
            throw new AppError('INVALID_VERIFICATION_CODE', 400);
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

    public function account(Request $request): JsonResponse
    {
        $address = $this->account->addresses($request->user())[0] ?? null;

        return response()->json([
            'user'           => $this->account->publicUser($request->user()),
            'address'        => $address ? implode(' - ', [$address['cityAr'], $address['area'], $address['street']]) : null,
            'preferences'    => [
                'inAppNotifications' => true, 'emailNotifications' => false,
                'notificationCategories' => ['orders' => true, 'delivery' => true, 'account' => true],
            ],
            'appPreferences' => [
                'locale' => app()->getLocale() === 'en' ? 'en' : 'ar', 'theme' => 'system',
                'automaticDirection' => true, 'layoutDirection' => app()->getLocale() === 'en' ? 'ltr' : 'rtl',
            ],
        ]);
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
            AccountService::DELETED   => response()->noContent(),
            AccountService::NOT_FOUND => throw new AppError('ADDRESS_NOT_FOUND', 404),
            default                   => throw new AppError('ADDRESS_IN_USE', 409, __('لا يمكن حذف عنوان مرتبط بطلبات سابقة.')),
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
