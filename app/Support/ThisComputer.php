<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * هل الصفحة مفتوحة من كمبيوتر المتجر نفسه، لا من الإنترنت ولا من جهاز آخر على الشبكة؟
 * زوار النفق (ngrok) يصلون من 127.0.0.1 أيضاً، لكن النفق يضيف X-Forwarded-* لكل طلب، والزائر لا يقدر أن يزيلها.
 * وموقع غريب مفتوح بمتصفح هذا الكمبيوتر يقدر أن يرسل طلباً إليه، لكن المتصفح يكتب اسم ذلك الموقع في Origin.
 */
final class ThisComputer
{
    private const FROM_OUTSIDE = ['X-Forwarded-For', 'X-Forwarded-Host', 'X-Forwarded-Proto', 'Forwarded', 'Via'];
    private const ITS_NAMES = ['127.0.0.1', 'localhost', '[::1]'];

    public static function opened(?Request $request = null): bool
    {
        $request ??= request();
        $sender = $request->headers->get('Origin');

        return in_array($request->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true)
            && ! collect(self::FROM_OUTSIDE)->contains(fn (string $header) => $request->headers->has($header))
            && ($sender === null || in_array(parse_url($sender, PHP_URL_HOST), self::ITS_NAMES, true));
    }
}
