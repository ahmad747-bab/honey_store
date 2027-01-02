<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * لغة ردود الـ API (الرسائل والأخطاء) من ترويسة Accept-Language التي يرسلها التطبيق.
 * "en..." → الإنكليزية، وأي شيء آخر → العربية.
 */
class ApiLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $header = strtolower(trim((string) $request->header('Accept-Language')));

        App::setLocale(str_starts_with($header, 'en') ? 'en' : 'ar');

        return $next($request);
    }
}
