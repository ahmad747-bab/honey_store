<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

class BackupStoreTest extends TestCase
{
    private string $folder;

    protected function setUp(): void
    {
        parent::setUp();
        $this->folder = storage_path('framework/testing/backups-' . uniqid());
        config(['store.backup.path' => $this->folder]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->folder);
        parent::tearDown();
    }

    public function test_it_saves_the_database_and_keeps_only_the_newest_copies(): void
    {
        foreach (['honey-store-2026-01-01_030000', 'honey-store-2026-01-02_030000', 'my-own-folder'] as $old) {
            File::ensureDirectoryExists("{$this->folder}/{$old}");
        }

        $this->artisan('store:backup', ['--keep' => 2])->assertSuccessful();

        $names = array_map('basename', File::directories($this->folder));
        $this->assertCount(3, $names);
        $this->assertContains('my-own-folder', $names);
        $this->assertContains('honey-store-2026-01-02_030000', $names);
        $new = collect($names)->first(fn ($name) => ! in_array($name, ['my-own-folder', 'honey-store-2026-01-02_030000'], true));
        $this->assertSame('PGDMP', file_get_contents("{$this->folder}/{$new}/database.dump", length: 5));
    }

    public function test_a_failed_copy_leaves_nothing_behind_and_deletes_no_old_one(): void
    {
        File::ensureDirectoryExists("{$this->folder}/honey-store-2026-01-01_030000");
        File::ensureDirectoryExists("{$this->folder}/honey-store-2026-01-02_030000");
        config(['database.connections.pgsql.port' => 1]);

        $this->artisan('store:backup', ['--keep' => 1])->assertFailed();

        $this->assertCount(2, File::directories($this->folder));
    }
}
