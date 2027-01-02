<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** صفحات الموقع ومعلومات الـ API تنزل مضغوطة (نحو ربع الحجم)، لأن Apache هنا لا يضغط. الملفات الجاهزة يتكفل بها public/.htaccess */
class CompressPages
{
    private const SMALLEST = 1024;   // أقصر من هذا لا يستحق

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $body = $response->getContent();
        if (! is_string($body) || strlen($body) < self::SMALLEST || $response->headers->has('Content-Encoding')
            || ! preg_match('~^(text/html|application/json)~', (string) $response->headers->get('Content-Type'))) {
            return $response;
        }

        $response->setVary('Accept-Encoding', false);
        if (in_array('gzip', $request->getEncodings(), true)) {
            $response->setContent(gzencode($body, 5));
            $response->headers->set('Content-Encoding', 'gzip');
            $response->headers->remove('Content-Length');
        }

        return $response;
    }
}
