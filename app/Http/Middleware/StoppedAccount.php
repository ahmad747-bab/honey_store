<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/** حساب أوقفه المتجر وصاحبه داخل من قبل: يخرج من أول صفحة يفتحها، ولا يقدر أن يطلب. (التطبيق: AppServiceProvider) */
class StoppedAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = Auth::guard('web')->user();
        if (! $user || $user->is_active) {
            return $next($request);
        }
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        $message = __('هذا الحساب غير مفعّل حالياً. يرجى التواصل مع الإدارة.');

        return $request->expectsJson() ? response()->json(['message' => $message], 401) : redirect()->route('auth.access')->withErrors(['email' => $message]);
    }
}
