<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** تجهيز السيرفر الحقيقي: تعليمات الحماية، صفحات السياسات، الحزمة النظيفة، وفحص الجاهزية */
class LaunchTest extends TestCase
{
    use DatabaseTransactions;

    public function test_pages_tell_the_browser_to_protect_the_visitor(): void
    {
        $this->get('/about')->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeaderMissing('Strict-Transport-Security');
        $this->getJson('/app/api/products')->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_https_only_is_asked_for_on_the_real_server_alone(): void
    {
        $this->app['env'] = 'production';

        $this->get('https://localhost/about')->assertHeader('Strict-Transport-Security');
        $this->get('http://localhost/about')->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_policy_pages_open_in_both_languages_and_are_linked(): void
    {
        $pages = ['privacy' => ['سياسة الخصوصية', 'Privacy policy'], 'terms' => ['شروط الاستخدام والبيع', 'Terms of use'], 'returns' => ['الإلغاء والإرجاع', 'Cancellation and returns']];
        foreach ($pages as $page => [$ar, $en]) {
            $this->withSession(['locale' => 'ar'])->get("/{$page}")->assertOk()->assertSee($ar);
            $this->withSession(['locale' => 'en'])->get("/{$page}")->assertOk()->assertSee($en);
            $this->get('/')->assertSee(route($page), false);
        }
        $this->get('/access')->assertSee('data-policy-note', false);
    }

    public function test_the_launch_copy_keeps_products_and_leaves_people_behind(): void
    {
        $folder = storage_path('framework/testing/launch-' . uniqid());
        $before = [DB::table('products')->count(), DB::table('users')->count(), DB::table('orders')->count()];

        try {
            $this->artisan('store:launch-copy', ['--to' => $folder])
                ->expectsOutputToContain("منتجات {$before[0]}،")
                ->expectsOutputToContain('حسابات 0، طلبات 0.')
                ->assertSuccessful();
            $this->assertFileDoesNotExist("{$folder}/full.dump");
            $this->assertSame('PGDMP', file_get_contents("{$folder}/database.dump", length: 5));
        } finally {
            File::deleteDirectory($folder);
        }

        $this->assertSame($before, [DB::table('products')->count(), DB::table('users')->count(), DB::table('orders')->count()]);
        $this->assertNull(DB::selectOne('SELECT 1 FROM pg_database WHERE datname = ?', [DB::getDatabaseName() . '_launch']));
    }

    public function test_the_launch_copy_does_not_run_on_the_real_server(): void
    {
        $this->app['env'] = 'production';

        $this->artisan('store:launch-copy')->assertFailed();
    }

    public function test_the_readiness_check_names_what_is_missing(): void
    {
        config(['app.debug' => true, 'mail.default' => 'log']);

        $this->artisan('store:ready')
            ->expectsOutputToContain('✘ تفاصيل الأخطاء مخفية')
            ->expectsOutputToContain('✘ الإيميل يُرسل فعلاً')
            ->assertFailed();
    }
}
