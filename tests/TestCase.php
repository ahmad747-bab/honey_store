<?php

namespace Tests;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * كل اختبار يعمل على قاعدة hony_store_test داخل transaction يُلغى في النهاية،
 * فلا تبقى أي بيانات، ولا تُلمس قاعدة التطوير أبداً.
 *
 * تجهيز القاعدة مرة واحدة (أو بعد تغيير البنية):  php artisan store:test-db
 */
abstract class TestCase extends BaseTestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        // حماية: لا نشغّل الاختبارات إلا على قاعدة اسمها ينتهي بـ _test
        $database = (string) DB::connection()->getDatabaseName();
        if (! str_ends_with($database, '_test')) {
            $this->fail("الاختبارات تعمل فقط على قاعدة *_test، والقاعدة الحالية: {$database}");
        }

        // المجاميع بالاختبارات بلا رسوم توصيل. DeliveryFeesTest يجرّبها
        config(['store.delivery_fees' => []]);

        // لا اتصال حقيقي بالإنترنت (Gemini/Groq) أثناء الاختبارات
        Http::preventStrayRequests();
    }

    /** مستخدم آخر = متصفح آخر: الجلسة لا تحمل كلمة سر من كان قبله (AuthenticateSession يقارنها) */
    public function be(Authenticatable $user, $guard = null)
    {
        $this->app['session']->forget('password_hash_web');

        return parent::be($user, $guard ?? 'web');
    }

    /** بالواقع كل طلب يبدأ من جديد، وصفحات الموقع حارسها web. هون يبقى حارس التطبيق (sanctum) من الطلب السابق */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null)
    {
        if (! preg_match('#^(?:https?://[^/]+)?/?(?:app/)?api/#', (string) $uri)) {
            $this->app['auth']->shouldUse('web');
        }

        return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
    }
}
