<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Store\Contracts\OrderService;
use App\Support\OrderRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * الطلبات من التطبيق: نفس قواعد سلة الموقع ونفس حساب الأسعار والمخزون (OrderService).
 */
class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $perPage = max(1, min(50, (int) $request->query('per_page', 10)));
        $page = $this->orders->forUser($request->user(), $perPage);

        return response()->json([
            'orders'   => $page->items(),
            'page'     => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'total'    => $page->total(),
            'statuses' => config('store.order_statuses'),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
            return response()->json(['message' => __('يرجى تأكيد بريدك الإلكتروني أولاً من صفحة رمز التحقق، ثم أعد إرسال الطلب.')], 403);
        }

        $validated = $request->validate(OrderRules::rules(), OrderRules::messages());

        return response()->json(['order' => $this->orders->place($user, $validated)], 201);
    }
}
