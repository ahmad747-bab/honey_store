<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Env;

// Apache على ويندوز (PHP thread-safe): putenv مشترك بين الطلبات المتزامنة، فطلب بيخلص بيمسح .env عن طلب تاني
// ("No application encryption key"). بدونه كل طلب بيقرأ قيمه من $_SERVER/$_ENV الخاصة فيه.
Env::disablePutenv();

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\SetLocale::class,
        ]);

        // API التطبيق: اللغة من ترويسة Accept-Language
        $middleware->api(prepend: [
            \App\Http\Middleware\ApiLocale::class,
        ]);

        // لا يوجد route باسم login؛ صفحة الدخول هي auth.access
        $middleware->redirectGuestsTo(fn () => route('auth.access'));
        $middleware->redirectUsersTo('/');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // التطبيق بلا توكن أو بتوكن منتهٍ: رسالة واضحة بلغته بدل "Unauthenticated."
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => __('يرجى تسجيل الدخول أولاً.')], 401);
            }
        });
    })->create();
