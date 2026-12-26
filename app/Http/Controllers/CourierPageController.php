<?php

namespace App\Http\Controllers;

use App\Services\Delivery\CourierPortal;
use App\Services\Delivery\FailedDelivery;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Validation\Rule;

/**
 * صفحة المندوب من رابطه الخاص، بلا حساب. الأزرار تعمل بدون إعادة تحميل الصفحة، لأن إعادة التحميل
 * توقف مشاركة الموقع. المنطق في CourierPortal.
 */
class CourierPageController extends Controller
{
    public function __construct(private readonly CourierPortal $portal)
    {
    }

    public function show(string $token): View
    {
        App::setLocale('ar');

        return view('courier.page', $this->portal->page($this->courier($token)) + ['token' => $token]);
    }

    /** ما تغيّر منذ البصمة التي عند الصفحة: طلب جديد، أو تعديل من المتجر */
    public function state(Request $request, string $token): JsonResponse
    {
        return $this->answer($token, $request->string('stamp')->toString());
    }

    public function step(Request $request, string $token, int $delivery, string $step): JsonResponse
    {
        $courier = $this->courier($token);
        match ($step) {
            'start' => $this->portal->start($courier, $delivery, $request->boolean('share')),
            'stop', 'arrived', 'delivered' => $this->portal->{$step}($courier, $delivery),
            'failed' => (function () use ($request, $courier, $delivery) {
                $why = $request->validate(['reason' => ['required', Rule::in(array_keys(FailedDelivery::REASONS))], 'note' => ['nullable', 'string', 'max:200']]);
                $this->portal->failed($courier, $delivery, $why['reason'], $why['note'] ?? null);
            })(),
        };

        return $this->answer($token);
    }

    public function locate(Request $request, string $token, int $delivery): JsonResponse
    {
        $at = $request->validate(['lat' => ['required', 'numeric', 'between:-90,90'], 'lng' => ['required', 'numeric', 'between:-180,180'], 'accuracy' => ['nullable', 'numeric', 'min:0']]);
        $this->portal->locate($this->courier($token), $delivery, (float) $at['lat'], (float) $at['lng'], isset($at['accuracy']) ? (float) $at['accuracy'] : null);

        return response()->json(['ok' => true]);
    }

    private function answer(string $token, ?string $known = null): JsonResponse
    {
        App::setLocale('ar');
        $page = $this->portal->page($this->courier($token));
        $same = $known !== null && $known === $page['stamp'];

        return response()->json(['stamp' => $page['stamp'], 'live' => $page['live']] + ($same ? [] : [
            'ids' => array_column($page['orders'], 'order'), 'html' => view('courier.orders', $page)->render(),
        ]))->header('Cache-Control', 'no-store');
    }

    private function courier(string $token)
    {
        return $this->portal->courier($token) ?? abort(404);
    }
}
