<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Symfony\Component\HttpFoundation\Response;

/**
 * الأعمال المؤجلة (إرسال الإشعارات) تتم بعد الرد، لكن Apache لا يقفل الرد قبل أن تنتهي، فتبقى الصفحة ناطرة ثواني.
 * مع طول الرد وإغلاق الاتصال يعرف المتصفح أن الجواب كامل ويكمّل فوراً.
 */
class AnswerFirst
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (PHP_SAPI === 'apache2handler' && count(app(DeferredCallbackCollection::class)) && is_string($response->getContent())) {
            $response->headers->set('Connection', 'close');
            if (! $response->isEmpty()) {
                $response->headers->set('Content-Length', (string) strlen($response->getContent()));
            }
        }

        return $response;
    }
}
