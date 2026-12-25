<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppAccount;
use App\Services\MobileApp\AppPush;
use App\Services\MobileApp\AppQuickLogin;
use App\Services\Notify\BrowserPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** جهاز الزبون: إشعاراته والدخول ببصمته */
class DeviceController extends Controller
{
    /** المفتاح العام الذي يحتاجه المتصفح ليشترك بالإشعارات */
    public function pushKey(): JsonResponse
    {
        return response()->json(['publicKey' => BrowserPush::key()]);
    }

    public function register(Request $request, AppPush $push): Response
    {
        $web = $request->input('channel') !== 'expo';
        $data = $request->validate([
            'channel' => ['required', 'in:web,expo'],
            'locale'  => ['sometimes', 'in:ar,en'],
        ] + ($web ? BrowserPush::rules() : ['address' => ['required', 'string', 'max:2000', 'regex:/^Expo(nent)?PushToken\[.+\]$/']]));
        $push->register($request->user(), $data['channel'], $data['address'], $data['keys'] ?? null, $data['locale'] ?? app()->getLocale());

        return response()->noContent();
    }

    public function forget(Request $request, AppPush $push): Response
    {
        $push->forget($request->user(), (string) $request->input('address'));

        return response()->noContent();
    }

    public function enableQuickLogin(Request $request, AppQuickLogin $quick): JsonResponse
    {
        return response()->json(['key' => $quick->enable($request->user())], 201);
    }

    public function quickLogin(Request $request, AppQuickLogin $quick, AppAccount $account): JsonResponse
    {
        $user = $quick->user((string) $request->input('key'));

        return response()->json(['user' => $account->publicUser($user), 'session' => $account->newSession($user)]);
    }

    public function disableQuickLogin(Request $request, AppQuickLogin $quick): Response
    {
        $quick->disable((string) $request->input('key'));

        return response()->noContent();
    }
}
