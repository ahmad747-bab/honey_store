<?php

namespace App\Support;

use Illuminate\Support\Facades\Process;

/** نسخة من قاعدة كاملة بملف واحد (pg_dump)، وإرجاعها (pg_restore). كلاهما يرجع null إذا نجح، أو سبب الفشل */
final class DatabaseDump
{
    public static function save(string $file, string $database, array $options = []): ?string
    {
        $problem = self::run('pg_dump', ['-Fc', ...$options, '-f', $file, $database]);

        return $problem ?? (is_file($file) && filesize($file) > 0 ? null : 'الملف فارغ');
    }

    /** إلى قاعدة فارغة موجودة */
    public static function restore(string $file, string $database): ?string
    {
        return self::run('pg_restore', ['--exit-on-error', '--no-owner', '--no-privileges', '-d', $database, $file]);
    }

    private static function run(string $tool, array $arguments): ?string
    {
        $db = config('database.connections.pgsql');

        // كلمة السر بمتغير بيئة، لا في سطر الأمر
        $result = Process::timeout(600)->env(['PGPASSWORD' => (string) $db['password']])->run([
            self::program($tool), '-h', $db['host'], '-p', (string) $db['port'], '-U', $db['username'], ...$arguments,
        ]);

        return $result->successful() ? null : (trim($result->errorOutput()) ?: "فشل {$tool}");
    }

    private static function program(string $tool): string
    {
        // على ويندوز ليس في PATH عادةً: نأخذ أحدث نسخة منصّبة
        $found = glob("C:/Program Files/PostgreSQL/*/bin/{$tool}.exe") ?: [];
        natsort($found);
        $dump = config('store.backup.pg_dump') ?: (end($found) ? str_replace("{$tool}.exe", 'pg_dump.exe', end($found)) : 'pg_dump');

        return $tool === 'pg_dump' ? $dump : preg_replace('/pg_dump(?=(\.exe)?$)/', $tool, $dump);   // البرنامجان في نفس المجلد
    }
}
