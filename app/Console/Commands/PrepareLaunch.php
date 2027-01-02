<?php

namespace App\Console\Commands;

use App\Support\DatabaseDump;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use PDO;

/**
 * حزمة نقل المتجر إلى السيرفر الحقيقي: نسخة من القاعدة بلا أي حساب أو طلب، ومعها باركود شام كاش ونسخة الويب من التطبيق (public/m).
 * تبقى المنتجات والأسعار والمخزون، ورسوم التوصيل، وحساب شام كاش. قاعدة هذا الكمبيوتر لا تتغيّر.
 *
 * php artisan store:launch-copy
 * الحزمة: storage/app/launch، والخطوة التالية في deploy/README.md
 */
class PrepareLaunch extends Command
{
    protected $signature = 'store:launch-copy {--offers : إبقاء العروض الشغّالة} {--suppliers : إبقاء الموردين وأسعارهم} {--to= : مجلد غير المعتاد}';

    protected $description = 'تجهيز نسخة نظيفة من المتجر لنقلها إلى السيرفر الحقيقي';

    public function handle(): int
    {
        $cfg = config('database.connections.pgsql');
        $copy = $cfg['database'] . '_launch';
        if (app()->environment('production') || ! preg_match('/^[A-Za-z0-9_]+$/', $copy)) {
            $this->error('هذا الأمر لكمبيوتر التطوير فقط.');

            return self::FAILURE;
        }

        $folder = rtrim((string) ($this->option('to') ?: storage_path('app/launch')), '/\\');
        File::ensureDirectoryExists($folder, 0700);
        $server = $this->connect($cfg, 'postgres');
        $server->exec("DROP DATABASE IF EXISTS \"{$copy}\"");

        try {
            // نسخ ثم إرجاع، لا TEMPLATE: ذاك يفشل إذا كان الموقع أو برنامج قواعد بيانات مفتوحاً
            $server->exec("CREATE DATABASE \"{$copy}\"");
            $problem = DatabaseDump::save("{$folder}/full.dump", $cfg['database']) ?? DatabaseDump::restore("{$folder}/full.dump", $copy);
            if ($problem === null) {
                $counts = $this->clean($this->connect($cfg, $copy));
                $problem = DatabaseDump::save("{$folder}/database.dump", $copy, ['--no-owner', '--no-privileges']);
            }
        } catch (\PDOException $e) {
            $problem = $e->getMessage();
        } finally {
            File::delete("{$folder}/full.dump");   // فيه بيانات الزبائن
            $server->exec("DROP DATABASE IF EXISTS \"{$copy}\" WITH (FORCE)");
        }
        if ($problem !== null) {
            $this->error("ما نجحت النسخة: {$problem}");

            return self::FAILURE;
        }

        File::deleteDirectory("{$folder}/sham-cash");
        foreach (File::isDirectory(storage_path('app/private/sham-cash')) ? File::files(storage_path('app/private/sham-cash')) : [] as $qr) {   // الباركود فقط، لا إيصالات الزبائن
            File::ensureDirectoryExists("{$folder}/sham-cash");
            File::copy($qr->getPathname(), "{$folder}/sham-cash/{$qr->getFilename()}");
        }
        File::deleteDirectory("{$folder}/m");
        File::isDirectory(public_path('m')) && File::copyDirectory(public_path('m'), "{$folder}/m");

        $this->info("الحزمة جاهزة: {$folder}");
        $this->line("منتجات {$counts['products']}، أحجام {$counts['variants']}، عروض {$counts['offers']}، موردون {$counts['suppliers']}، حسابات {$counts['users']}، طلبات {$counts['orders']}.");
        $this->line('الأدمن يُنشأ على السيرفر: php artisan store:admin');

        return self::SUCCESS;
    }

    private function clean(PDO $db): array
    {
        $db->exec(<<<'SQL'
            TRUNCATE TABLE users RESTART IDENTITY CASCADE;
            TRUNCATE TABLE personal_access_tokens, page_devices, password_reset_tokens, sessions, cache, cache_locks, jobs, job_batches, failed_jobs RESTART IDENTITY;
        SQL);
        $db->exec($this->option('offers')
            ? 'DELETE FROM offers WHERE NOT is_active OR (ends_at IS NOT NULL AND ends_at <= now())'
            : 'TRUNCATE TABLE offers RESTART IDENTITY CASCADE');
        $this->option('suppliers') || $db->exec('TRUNCATE TABLE suppliers RESTART IDENTITY CASCADE');

        return $db->query('SELECT (SELECT count(*) FROM products) products, (SELECT count(*) FROM product_variants) variants, (SELECT count(*) FROM offers) offers,
            (SELECT count(*) FROM suppliers) suppliers, (SELECT count(*) FROM users) users, (SELECT count(*) FROM orders) orders')->fetch(PDO::FETCH_ASSOC);
    }

    private function connect(array $cfg, string $database): PDO
    {
        return new PDO("pgsql:host={$cfg['host']};port={$cfg['port']};dbname={$database}", $cfg['username'], $cfg['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    }
}
