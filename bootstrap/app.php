<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Env;
use Illuminate\Validation\ValidationException;

// Apache على ويندوز (PHP thread-safe): putenv مشترك بين الطلبات المتزامنة، فطلب بيخلص بيمسح .env عن طلب تاني
// ("No application encryption key"). بدونه كل طلب بيقرأ قيمه من $_SERVER/$_ENV الخاصة فيه.
Env::disablePutenv();

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        // تطبيق HoneyFlow: نفس شكل سيرفره الأصلي
        then: fn () => \Illuminate\Support\Facades\Route::middleware('api')->prefix('app/api')->group(base_path('routes/mobile-app.php')),
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\SetLocale::class,
            \App\Http\Middleware\StoppedAccount::class,
        ]);

        // تغيير كلمة المرور يخرج كل متصفح آخر داخل بنفس الحساب (التطبيق: User::signOutEverywhereElse)
        $middleware->authenticateSessions();

        // المورد والمندوب والزبون يفتحون رابطهم ويضغطون بعد ساعات أحياناً: الرمز في الرابط يكفي، فلا يوقفه انتهاء الجلسة
        $middleware->validateCsrfTokens(except: ['supplier/*', 'courier/*', 'track/*']);

        // API التطبيق: اللغة من ترويسة Accept-Language
        $middleware->api(prepend: [
            \App\Http\Middleware\ApiLocale::class,
        ]);

        $middleware->prepend([\App\Http\Middleware\SecurityHeaders::class, \App\Http\Middleware\HideErrorDetails::class, \App\Http\Middleware\AnswerFirst::class, \App\Http\Middleware\CompressPages::class, \App\Http\Middleware\CleanText::class]);

        $middleware->alias(['admin' => \App\Http\Middleware\EnsureAdmin::class, 'unpaid' => \App\Http\Middleware\CancelUnpaidOrders::class]);

        // لا يوجد route باسم login؛ صفحة الدخول هي auth.access
        $middleware->redirectGuestsTo(fn () => route('auth.access'));
        $middleware->redirectUsersTo('/');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*', 'app/api/*') || $request->expectsJson(),
        );

        // قائمة وصلت مكان نص (email[]=x) لا تعود إلى النموذج، لأنه يطبع نصاً فتتوقف الصفحة
        $exceptions->render(function (ValidationException $e, Request $request) {
            $rules = $e->validator->getRules();
            $lists = array_filter(array_keys($e->errors()), fn (string $field) => is_array($request->input($field)) && ! in_array('array', $rules[$field] ?? [], true));
            if ($lists !== []) {
                $request->replace(Arr::except($request->input(), $lists));
            }

            return null;
        });

        // HoneyFlow يفهم الأخطاء من الحقل code
        $exceptions->render(function (\Throwable $e, Request $request) {
            if (! $request->is('app/api/*')) {
                return null;
            }
            [$code, $status] = match (true) {
                $e instanceof \Illuminate\Auth\AuthenticationException                 => ['UNAUTHENTICATED', 401],
                $e instanceof \Illuminate\Http\Exceptions\ThrottleRequestsException     => ['RATE_LIMITED', 429],
                $e instanceof ValidationException                                       => [match (array_key_first($e->errors())) {
                    'cityCode'              => 'INVALID_ADDRESS_CITY',
                    'phone'                 => 'INVALID_ADDRESS_PHONE',
                    'latitude', 'longitude' => 'INVALID_ADDRESS_COORDINATES',
                    default                 => 'VALIDATION_ERROR',
                }, 422],
                default => [null, 0],
            };

            return $code ? response()->json(['code' => $code, 'message' => $e->getMessage(), 'field' => null], $status) : null;
        });

        // التطبيق بلا توكن أو بتوكن منتهٍ: رسالة واضحة بلغته بدل "Unauthenticated."
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => __('يرجى تسجيل الدخول أولاً.')], 401);
            }
        });
    })->create();
