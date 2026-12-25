<?php

namespace App\Http\Controllers;

use App\Services\Delivery\OrderTracking;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;

/** تتبّع الطلب من رابط واتساب بلا حساب، وحالته الحيّة (تستعملها أيضاً «طلباتي»). المنطق في OrderTracking */
class TrackPageController extends Controller
{
    public function __construct(private readonly OrderTracking $tracking)
    {
    }

    public function show(string $token): View
    {
        return view('track.page', ($this->tracking->page($token) ?? abort(404)) + ['token' => $token]);
    }

    public function live(string $token): JsonResponse
    {
        return response()->json($this->tracking->live($token) ?? abort(404))->header('Cache-Control', 'no-store');
    }
}
