<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureRateLimiting();
    }

    /**
     * حدود عدد الطلبات لحماية الدخول من التخمين، والشات بوت من استنزاف رصيد الـ API.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $key = Str::lower((string) $request->input('email')) . '|' . $request->ip();

            return Limit::perMinute(5)->by($key)->response(function (Request $request, array $headers) {
                $seconds = (int) ($headers['Retry-After'] ?? 60);

                return back()
                    ->withErrors(['email' => "محاولات دخول كثيرة. يرجى المحاولة بعد {$seconds} ثانية."])
                    ->onlyInput('email');
            });
        });

        RateLimiter::for('register', function (Request $request) {
            return Limit::perHour(10)->by($request->ip())->response(function () {
                return back()
                    ->withErrors(['email' => 'تم تجاوز عدد محاولات إنشاء الحساب. يرجى المحاولة لاحقاً.'])
                    ->withInput(request()->except('password', 'password_confirmation'));
            });
        });

        RateLimiter::for('chatbot', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            $tooMany = fn () => response()->json([
                'reply' => 'لقد أرسلت رسائل كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
            ], 429);

            return [
                Limit::perMinute(10)->by('chatbot-min:' . $key)->response($tooMany),
                Limit::perDay(150)->by('chatbot-day:' . $key)->response($tooMany),
            ];
        });

        // رموز التحقق: منع تخمين الرمز وإغراق البريد بالرسائل
        RateLimiter::for('auth-codes', function (Request $request) {
            $key = Str::lower((string) ($request->input('email') ?: $request->user()?->email)) . '|' . $request->ip();

            return Limit::perMinute(6)->by('auth-codes:' . $key)->response(function () {
                return back()->withInput(request()->only('email'))
                    ->withErrors(['code' => 'محاولات كثيرة. يرجى الانتظار دقيقة ثم المحاولة مجدداً.']);
            });
        });

        RateLimiter::for('orders', function (Request $request) {
            return Limit::perMinute(5)->by((string) ($request->user()?->id ?: $request->ip()));
        });
    }
}
