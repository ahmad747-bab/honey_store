<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use PDO;

/**
 * يجهّز قاعدة بيانات الاختبارات (hony_store_test) كنسخة من قاعدة التطوير:
 * نفس الجداول والقيود والكتالوج، لكن بدون أي حسابات أو طلبات، وبمخزون 100 لكل عبوة متوفرة.
 *
 * الاستخدام:  php artisan store:test-db
 * ثم:         php artisan test
 *
 * (بنية القاعدة أُنشئت خارج Laravel، لذلك لا تكفي migrations لبنائها من الصفر.)
 */
class PrepareTestDatabase extends Command
{
    protected $signature = 'store:test-db {--force : إعادة الإنشاء حتى لو كانت القاعدة موجودة}';

    protected $description = 'إنشاء/تحديث قاعدة بيانات الاختبارات من قاعدة التطوير (بدون بيانات الزبائن)';

    public function handle(): int
    {
        if (app()->environment('production')) {
            $this->error('لا يُسمح بتشغيل هذا الأمر في production.');

            return self::FAILURE;
        }

        $cfg = config('database.connections.pgsql');
        $source = $cfg['database'];
        $target = $source . '_test';

        if (! preg_match('/^[A-Za-z0-9_]+$/', $source)) {
            $this->error("اسم قاعدة غير متوقع: {$source}");

            return self::FAILURE;
        }

        $admin = $this->connect($cfg, 'postgres');

        $exists = (bool) $admin->query("select 1 from pg_database where datname = " . $admin->quote($target))->fetchColumn();
        if ($exists) {
            $admin->exec("DROP DATABASE \"{$target}\"");
        }

        try {
            // نسخة كاملة من البنية والبيانات (يتطلب ألا يكون هناك اتصال مفتوح بقاعدة التطوير لحظتها)
            $admin->exec("CREATE DATABASE \"{$target}\" TEMPLATE \"{$source}\"");
        } catch (\PDOException $e) {
            $this->error('تعذّر نسخ القاعدة: ' . $e->getMessage());
            $this->line('غالباً هناك اتصال مفتوح بقاعدة التطوير؛ أعد المحاولة بعد ثوانٍ.');

            return self::FAILURE;
        }

        $test = $this->connect($cfg, $target);
        $test->exec(<<<'SQL'
            -- حذف بيانات الزبائن والعروض والموردين وكل ما يرتبط بها (طلبات، عناوين، دفعات، توصيل، توريد...)
            TRUNCATE TABLE users, offers, suppliers RESTART IDENTITY CASCADE;
            TRUNCATE TABLE cache, cache_locks, sessions, page_devices, store_settings;
            -- مخزون ثابت ومعروف للاختبارات
            UPDATE product_variants SET stock_quantity = CASE WHEN is_active THEN 100 ELSE 0 END;
        SQL);

        $counts = $test->query("select (select count(*) from products) p, (select count(*) from product_variants) v, (select count(*) from users) u")->fetch(PDO::FETCH_ASSOC);
        $this->info("قاعدة الاختبارات جاهزة: {$target} — منتجات {$counts['p']}، عبوات {$counts['v']}، مستخدمون {$counts['u']}.");

        return self::SUCCESS;
    }

    private function connect(array $cfg, string $database): PDO
    {
        return new PDO(
            "pgsql:host={$cfg['host']};port={$cfg['port']};dbname={$database}",
            $cfg['username'],
            $cfg['password'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
        );
    }
}
