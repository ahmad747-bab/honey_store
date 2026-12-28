<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;

/**
 * نسخة احتياطية: قاعدة البيانات كاملة، ومعها الملفات المرفوعة (رخص، إيصالات، صور).
 * على جهاز المتجر يشغّلها "Task Scheduler" كل ليلة. المجلد: STORE_BACKUP_PATH في .env.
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
        $db = config('database.connections.pgsql');

        // كلمة السر بمتغير بيئة، لا في سطر الأمر
        $result = Process::timeout(600)->env(['PGPASSWORD' => (string) $db['password']])->run([
            $this->pgDump(), '-Fc', '-h', $db['host'], '-p', (string) $db['port'], '-U', $db['username'], '-f', $dump, $db['database'],
        ]);
        if (! $result->successful() || ! is_file($dump) || filesize($dump) === 0) {
            File::deleteDirectory($part);
            $this->error('ما نجحت النسخة: ' . trim($result->errorOutput()));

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

    private function pgDump(): string
    {
        // على ويندوز ليس في PATH عادةً: نأخذ أحدث نسخة منصّبة
        $found = glob('C:/Program Files/PostgreSQL/*/bin/pg_dump.exe') ?: [];
        natsort($found);

        return config('store.backup.pg_dump') ?: (end($found) ?: 'pg_dump');
    }
}
