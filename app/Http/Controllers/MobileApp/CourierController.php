<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppCourier;
use App\Services\MobileApp\AppId;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** شاشات المندوب في التطبيق */
class CourierController extends Controller
{
    public function __construct(private readonly AppCourier $courier)
    {
    }

    public function assignments(Request $request): JsonResponse
    {
        return response()->json($this->courier->assignments($request->user()));
    }

    public function order(Request $request, string $orderId): JsonResponse
    {
        return response()->json($this->courier->order($request->user(), AppId::decode($orderId)));
    }

    public function history(Request $request): JsonResponse
    {
        return response()->json($this->courier->history($request->user(), $request->only('search', 'status', 'from', 'to', 'cursor')));
    }

    public function status(Request $request, string $assignmentId): JsonResponse
    {
        $id = AppId::decode($assignmentId);

        return response()->json($request->input('status') === 'failed'
            ? $this->courier->fail($request->user(), $id, (string) $request->input('reason'), $request->string('note')->toString())
            : $this->courier->setStatus($request->user(), $id, (string) $request->input('status')));
    }

    public function start(Request $request, string $assignmentId): JsonResponse
    {
        return response()->json($this->courier->startTracking($request->user(), AppId::decode($assignmentId)));
    }

    public function end(Request $request, string $assignmentId): JsonResponse
    {
        return response()->json($this->courier->endTracking($request->user(), AppId::decode($assignmentId)));
    }

    public function location(Request $request, string $assignmentId): JsonResponse
    {
        $point = $request->validate([
            'latitude'  => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy'  => ['nullable', 'numeric', 'min:0'],
        ]);

        return response()->json($this->courier->saveLocation(
            $request->user(), AppId::decode($assignmentId), (float) $point['latitude'], (float) $point['longitude'], isset($point['accuracy']) ? (float) $point['accuracy'] : null,
        ));
    }
}
