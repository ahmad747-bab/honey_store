<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppNotifications;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class NotificationController extends Controller
{
    public function __construct(private readonly AppNotifications $notifications)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $category = $request->text('category', 'all');

        return response()->json($this->notifications->list(
            $request->user(), $category === 'all' ? null : $category, $request->text('cursor') ?: null, min(50, max(1, (int) $request->query('limit', 20))),
        ));
    }

    public function readAll(Request $request): Response
    {
        $this->notifications->readAll($request->user());

        return response()->noContent();
    }

    public function read(Request $request, string $notificationId): Response
    {
        $this->notifications->markRead($request->user(), $notificationId);

        return response()->noContent();
    }

    public function destroy(Request $request, string $notificationId): Response
    {
        $this->notifications->hide($request->user(), $notificationId);

        return response()->noContent();
    }
}
