<?php

namespace App\Console\Commands;

use App\Support\DatabaseDump;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

/**
 * نسخة احتياطية: قاعدة البيانات كاملة، ومعها الملفات المرفوعة (رخص، إيصالات، صور).
 * تعمل كل ليلة: "Task Scheduler" على ويندوز، و cron على السيرفر (deploy/setup-server.sh). المجلد: STORE_BACKUP_PATH في .env.
 *
 * php artisan store:backup
 * كل نسخة مجلد باسم تاريخها: database.dump ومجلد files.
 * الاسترجاع: pg_restore -U postgres -d <قاعدة جديدة فارغة> database.dump
 */
class BackupStore extends Command
{
    protected $signature = 'store:backup {--keep=7 : كم نسخة تبقى، والأقدم تُحذف}';

    protected $description = 'نسخة احتياطية من قاعدة البيانات والملفات المرفوعة';

    public function handle(): int
    {
        $folder = rtrim((string) config('store.backup.path'), '/\\');
        if (! is_dir($folder) && ! mkdir($folder, 0700, true)) {
            $this->error("تعذّر إنشاء المجلد: {$folder}");

            return self::FAILURE;
        }
        $base = "{$folder}/honey-store-" . now(config('store.timezone'))->format('Y-m-d_His');
        // اسم مؤقت حتى تكتمل: النسخة الناقصة لا تُحسب نسخة
        $part = "{$base}.part";
        $dump = "{$part}/database.dump";
        File::ensureDirectoryExists($part, 0700);
        $problem = DatabaseDump::save($dump, config('database.connections.pgsql.database'));
        if ($problem !== null) {
            File::deleteDirectory($part);
            $this->error('ما نجحت النسخة: ' . $problem);

            return self::FAILURE;
        }

        $saved = true;
        foreach (['private' => storage_path('app/private'), 'public' => storage_path('app/public')] as $name => $from) {
            $saved = $saved && (! is_dir($from) || File::copyDirectory($from, "{$part}/files/{$name}"));
        }
        if (! $saved || ! rename($part, $base)) {
            File::deleteDirectory($part);
            $this->error('ما نجحت النسخة: تعذّر حفظ الملفات.');

            return self::FAILURE;
        }

        // لا يُحذف إلا مجلد يحمل اسم نسخة كاملة، والأقدم أولاً
        collect(File::directories($folder))
            ->filter(fn (string $dir) => preg_match('/^honey-store-\d{4}-\d{2}-\d{2}_\d{6}$/', basename($dir)) === 1)
            ->sortDesc()->values()->slice(max(1, (int) $this->option('keep')))
            ->each(fn (string $dir) => File::deleteDirectory($dir));
        $this->info("انحفظت النسخة: {$base}");

        return self::SUCCESS;
    }
}
