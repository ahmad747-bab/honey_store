<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppAccount;
use App\Services\MobileApp\AppPush;
use App\Services\MobileApp\AppQuickLogin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** جهاز الزبون: إشعاراته والدخول ببصمته */
class DeviceController extends Controller
{
    /** خدمات الإشعارات المعروفة فقط (Google و Apple و Mozilla و Microsoft)، ورمز Expo لملف APK */
    private const ADDRESSES = [
        'web'  => '~^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/~',
        'expo' => '/^Expo(nent)?PushToken\[.+\]$/',
    ];

    /** المفتاح العام الذي يحتاجه المتصفح ليشترك بالإشعارات */
    public function pushKey(): JsonResponse
    {
        return response()->json(['publicKey' => AppPush::webKey()]);
    }

    public function register(Request $request, AppPush $push): Response
    {
        $channel = $request->input('channel') === 'expo' ? 'expo' : 'web';
        $data = $request->validate([
            'channel'     => ['required', 'in:web,expo'],
            'locale'      => ['sometimes', 'in:ar,en'],
            'address'     => ['required', 'string', 'max:2000', 'regex:' . self::ADDRESSES[$channel]],
            'keys'        => ['required_if:channel,web', 'array'],
            'keys.p256dh' => ['required_if:channel,web', 'string', 'size:87'],
            'keys.auth'   => ['required_if:channel,web', 'string', 'size:22'],
        ]);
        $push->register($request->user(), $channel, $data['address'], $data['keys'] ?? null, $data['locale'] ?? app()->getLocale());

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
