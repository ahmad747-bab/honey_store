<?php

namespace App\Http\Middleware;

use App\Support\ThisComputer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** تفاصيل الأخطاء (الكود والاستعلامات) تظهر على هذا الكمبيوتر فقط. من فتح الموقع بالرابط أو من جهاز آخر يرى صفحة الخطأ العادية */
class HideErrorDetails
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! ThisComputer::opened($request)) {
            config(['app.debug' => false]);
        }

        return $next($request);
    }
}
