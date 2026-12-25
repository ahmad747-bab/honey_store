<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** تسأله اللوحة كل بضع ثوانٍ: هل وصل طلب بعد الرقم since؟ وهل تغيّر شيء مما تعرضه؟ */
class LiveController extends Controller
{
    public function __invoke(Request $request, AdminBoard $board, AdminOrders $orders): JsonResponse
    {
        $since = max(0, (int) $request->query('since'));
        $stamp = $board->stamp();
        $newest = $board->newestOrder();
        $new = $newest > $since ? $orders->newerThan($since) : ['count' => 0, 'orders' => []];

        return response()->json([
            'stamp'  => $stamp,
            'newest' => $newest,
            'count'  => $new['count'],
            'orders' => array_map(fn ($o) => [
                'id' => $o['id'], 'name' => $o['name'], 'city' => $o['city'], 'total' => number_format($o['total']),
                'url' => route('admin.orders', ['order' => $o['id']]),
            ], $new['orders']),
        ])->header('Cache-Control', 'no-store');
    }
}
