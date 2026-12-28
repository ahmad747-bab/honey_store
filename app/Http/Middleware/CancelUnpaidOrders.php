<?php

namespace App\Http\Middleware;

use App\Services\Store\Contracts\OrderService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * طلبات شام كاش التي فات موعد تحويلها تُلغى قبل أن يراها الأدمن أو صاحبها. مرة كل دقيقة تكفي.
 * هكذا تعمل المهلة ولو لم يكن على الجهاز مُجدول مهام (routes/console.php) شغّال.
 */
class CancelUnpaidOrders
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (Cache::add('unpaid-orders-checked', true, 60)) {
            $this->orders->cancelUnpaid();
        }

        return $next($request);
    }
}
