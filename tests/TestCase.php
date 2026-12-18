<?php

namespace Tests;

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

        // لا اتصال حقيقي بالإنترنت (Gemini/Groq) أثناء الاختبارات
        Http::preventStrayRequests();
    }
}
