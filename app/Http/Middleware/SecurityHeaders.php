<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** تعليمات الحماية للمتصفح: لا يُعرض الموقع داخل موقع آخر، ولا يستعمل غيره الكاميرا أو الموقع الجغرافي، وHTTPS فقط على السيرفر الحقيقي */
class SecurityHeaders
{
    private const ALWAYS = [
        'X-Frame-Options'        => 'SAMEORIGIN',
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy'        => 'strict-origin-when-cross-origin',
        'Permissions-Policy'     => 'camera=(self), microphone=(self), geolocation=(self), payment=()',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        foreach (self::ALWAYS as $name => $value) {
            $response->headers->set($name, $value, false);
        }
        if ($request->isSecure() && app()->environment('production')) {
            $response->headers->set('Strict-Transport-Security', 'max-age=15552000');
        }
        header_remove('X-Powered-By');

        return $response;
    }
}
