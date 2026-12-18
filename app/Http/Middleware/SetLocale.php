<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * يضبط لغة التطبيق من الجلسة في كل طلب (الافتراضي: العربية)،
 * بدل تكرار App::setLocale داخل كل route.
 */
class SetLocale
{
    public const SUPPORTED = ['ar', 'en'];

    public const COOKIE = 'locale';

    public function handle(Request $request, Closure $next): Response
    {
        // الجلسة أولاً، ثم الكوكي (يتذكر اختيار الزائر بين الزيارات)، ثم العربية
        $locale = $request->session()->get('locale') ?? $request->cookie(self::COOKIE) ?? 'ar';

        App::setLocale(in_array($locale, self::SUPPORTED, true) ? $locale : 'ar');

        return $next($request);
    }
}
