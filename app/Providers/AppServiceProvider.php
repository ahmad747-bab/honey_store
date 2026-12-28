<?php

namespace App\Providers;

use App\Models\BusinessProfile;
use App\Models\Offer;
use App\Models\OrderStatusEvent;
use App\Models\SupportMessage;
use App\Services\MobileApp\AppPush;
use App\Services\Notify\PageNotices;
use App\Services\MobileApp\AppQuickLogin;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->registerStoreServices();
    }

    /**
     * طبقة الخدمات: الكونترولرات تعتمد على الواجهات (Contracts) فقط.
     * STORE_BACKEND=database (الحالي) — وبعد الربط مع تطبيق HoneyFlow يُضاف 'honeyflow_api'
     * بتطبيقات تستدعي الـ API، ويكون التبديل بتغيير هذا الإعداد فقط.
     */
    private function registerStoreServices(): void
    {
        $backend = config('store.backend', 'database');

        $implementations = match ($backend) {
            'database' => [
                \App\Services\Store\Contracts\CatalogService::class => \App\Services\Store\Database\DatabaseCatalogService::class,
                \App\Services\Store\Contracts\OrderService::class   => \App\Services\Store\Database\DatabaseOrderService::class,
                \App\Services\Store\Contracts\AccountService::class => \App\Services\Store\Database\DatabaseAccountService::class,
                \App\Services\Store\Contracts\AuthService::class    => \App\Services\Store\Database\DatabaseAuthService::class,
            ],
            default => throw new \InvalidArgumentException("Unknown STORE_BACKEND [{$backend}]."),
        };

        foreach ($implementations as $contract => $implementation) {
            $this->app->singleton($contract, $implementation);
        }
        $this->app->singleton(\App\Services\Store\SecretOffers::class);

        $this->app->scoped(PageNotices::class);   // يجمع أخبار المندوب بالطلب الواحد

        // رموز التحقق: مخزّنة في الكاش حالياً (نفس أسلوب API HoneyFlow)
        $this->app->singleton(\App\Services\Store\Contracts\VerificationCodes::class, \App\Services\AuthCodeService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->readTextSafely();
        $this->configureRateLimiting();
        $this->sendAppNotices();
        Sanctum::authenticateAccessTokensUsing(fn (PersonalAccessToken $token, bool $isValid) => $isValid && $token->name !== AppQuickLogin::NAME && (bool) $token->tokenable?->is_active);

        // خلف نفق (ngrok/cloudflared) أو بروكسي: نثق بترويسات X-Forwarded-* فقط إذا حُدّد TRUSTED_PROXIES في .env
        if ($proxies = env('TRUSTED_PROXIES')) {
            \Illuminate\Http\Middleware\TrustProxies::at($proxies === '*' ? '*' : array_map('trim', explode(',', $proxies)));
        }
    }

    /**
     * إشعارات التطبيق والموقع وهو مغلق: بعد حفظ التغيير وبعد تجهيز الرد.
     */
    private function sendAppNotices(): void
    {
        OrderStatusEvent::created(function (OrderStatusEvent $event) {
            DB::afterCommit(fn () => defer(fn () => app(AppPush::class)->orderChanged($event->id)));
            app(PageNotices::class)->orderChanged($event);
        });
        SupportMessage::created(fn (SupportMessage $message) => app(PageNotices::class)->admins("message-{$message->id}"));
        BusinessProfile::saved(fn (BusinessProfile $profile) => app(PageNotices::class)->admins("business-{$profile->id}"));
        Offer::created(function (Offer $offer) {
            if ($offer->is_secret) {
                DB::afterCommit(fn () => defer(fn () => app(AppPush::class)->royalOffer($offer->id)));
            }
        });
    }

    /** $request->text('q'): النص المكتوب، أو البديل إذا وصل بدله قائمة (q[]=x) كانت ستوقف الصفحة بخطأ */
    private function readTextSafely(): void
    {
        Request::macro('text', function (string $key, string $default = ''): string {
            /** @var Request $this */
            $value = $this->input($key);

            return is_scalar($value) ? (string) $value : $default;
        });
    }

    /**
     * حدود عدد الطلبات لحماية الدخول من التخمين، والشات بوت من استنزاف رصيد الـ API.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $key = Str::lower($request->text('email')) . '|' . $request->ip();

            return Limit::perMinute(5)->by($key)->response(function (Request $request, array $headers) {
                $seconds = (int) ($headers['Retry-After'] ?? 60);

                return back()
                    ->withErrors(['email' => __('محاولات دخول كثيرة. يرجى المحاولة بعد :seconds ثانية.', ['seconds' => $seconds])])
                    ->withInput(['email' => $request->text('email')]);
            });
        });

        RateLimiter::for('register', function (Request $request) {
            return Limit::perHour(10)->by($request->ip())->response(function () {
                return back()
                    ->withErrors(['email' => __('تم تجاوز عدد محاولات إنشاء الحساب. يرجى المحاولة لاحقاً.')])
                    ->withInput(array_filter(request()->except('password', 'password_confirmation'), is_scalar(...)));
            });
        });

        RateLimiter::for('chatbot', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            $tooMany = fn () => response()->json([
                'reply' => __('لقد أرسلت رسائل كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.'),
            ], 429);

            return [
                // مشروع تخرج: حد مريح حتى ما يوقف التصوير إذا انكبست الأزرار ورا بعض بسرعة
                Limit::perMinute(40)->by('chatbot-min:' . $key)->response($tooMany),
                Limit::perDay(600)->by('chatbot-day:' . $key)->response($tooMany),
            ];
        });

        // صوت المساعد: كل رد بيتقسم لكم جملة، فحده أعلى من الرسائل
        RateLimiter::for('chatbot-voice', function (Request $request) {
            return Limit::perMinute(60)->by('chatbot-voice:' . ($request->user()?->id ?: $request->ip()))
                ->response(fn () => response()->json(['error' => 'too many'], 429));
        });

        // رموز التحقق: منع تخمين الرمز وإغراق البريد بالرسائل
        RateLimiter::for('auth-codes', function (Request $request) {
            $key = Str::lower($request->text('email') ?: (string) $request->user()?->email) . '|' . $request->ip();

            return Limit::perMinute(6)->by('auth-codes:' . $key)->response(function () {
                return back()->withInput(['email' => request()->text('email')])
                    ->withErrors(['code' => __('محاولات كثيرة. يرجى الانتظار دقيقة ثم المحاولة مجدداً.')]);
            });
        });

        // دخول التطبيق: نفس حد الموقع (5 بالدقيقة لكل بريد+IP) لكن برد JSON
        RateLimiter::for('api-login', function (Request $request) {
            // تطبيق HoneyFlow يرسل identifier بدل email
            $key = Str::lower($request->text('email', $request->text('identifier'))) . '|' . $request->ip();

            return Limit::perMinute(5)->by('api-login:' . $key)->response(function (Request $request, array $headers) {
                return response()->json([
                    'code'    => 'RATE_LIMITED',
                    'message' => __('محاولات كثيرة. يرجى الانتظار دقيقة ثم المحاولة مجدداً.'),
                ], 429, $headers);
            });
        });

        RateLimiter::for('orders', function (Request $request) {
            return Limit::perMinute(5)->by((string) ($request->user()?->id ?: $request->ip()));
        });
    }
}
