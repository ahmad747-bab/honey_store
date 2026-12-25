<?php

namespace App\Http\Controllers;

use App\Services\Notify\BrowserPush;
use App\Services\Notify\PageNotices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * زر «فعّل التنبيهات» بصفحة المورد والمندوب والتتبّع وحساب الزبون (js/notify.js)، وبطاقة إضافة الصفحة للشاشة الرئيسية.
 * لمن الصفحة: owner مكتوب في الـ route.
 */
class NotifyController extends Controller
{
    /** اسم الأيقونة على الشاشة الرئيسية، والاسم الكامل */
    private const APPS = [
        PageNotices::SUPPLIER => ['توريد إسراء', 'طلبات التوريد، عسل إسراء الملكي'],
        PageNotices::COURIER  => ['توصيل إسراء', 'طلبات التوصيل، عسل إسراء الملكي'],
        PageNotices::ORDER    => ['طلبي', 'تتبّع طلبي، عسل إسراء الملكي'],
    ];

    public function __construct(private readonly PageNotices $notices)
    {
    }

    public function on(Request $request): Response
    {
        $data = $request->validate(BrowserPush::rules() + ['locale' => ['in:ar,en'], 'again' => ['boolean']]);
        $this->notices->turnOn($this->owner($request), $this->id($request), $data['address'], $data['keys'], $data['locale'] ?? 'ar', ! ($data['again'] ?? false));

        return response()->noContent();
    }

    public function off(Request $request): Response
    {
        $this->notices->turnOff($this->owner($request), $this->id($request), (string) $request->input('address'));

        return response()->noContent();
    }

    /** الآيفون يعطي التنبيهات فقط لصفحة مضافة للشاشة الرئيسية، وهذا الملف يجعلها تفتح كتطبيق */
    public function app(Request $request): JsonResponse
    {
        $this->id($request);
        [$short, $name] = self::APPS[$this->owner($request)];
        $page = route(['supplier' => 'supplier.page', 'courier' => 'courier.page', 'order' => 'track.page'][$this->owner($request)], $request->route('token'), false);
        $icon = fn (string $file, int $size, string $purpose = 'any') => ['src' => "/icons/{$file}.png", 'sizes' => "{$size}x{$size}", 'type' => 'image/png', 'purpose' => $purpose];

        return response()->json([
            'name' => $name, 'short_name' => $short, 'lang' => 'ar', 'dir' => 'rtl', 'id' => $page, 'start_url' => $page, 'scope' => $page,
            'display' => 'standalone', 'background_color' => '#fff8ec', 'theme_color' => '#331606',
            'icons' => [$icon('icon-192', 192), $icon('icon-512', 512), $icon('icon-maskable', 512, 'maskable')],
        ], options: JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)->header('Content-Type', 'application/manifest+json');
    }

    private function owner(Request $request): string
    {
        return $request->route('owner');
    }

    private function id(Request $request): int
    {
        return $this->notices->ownerId($this->owner($request), $request->route('token'), $request->user()) ?? abort(404);
    }
}
