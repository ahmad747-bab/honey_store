<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // خيار "تذكرني" في تسجيل الدخول يحتاج عمود remember_token
        if (! Schema::hasColumn('users', 'remember_token')) {
            Schema::table('users', function (Blueprint $table) {
                $table->rememberToken();
            });
        }

        // واجهة التسجيل تتيح نوع النشاط "other_business"، فنضيفه لقيد CHECK
        DB::statement('ALTER TABLE business_profiles DROP CONSTRAINT IF EXISTS business_profiles_business_type_check');
        DB::statement("ALTER TABLE business_profiles ADD CONSTRAINT business_profiles_business_type_check CHECK (business_type IN ('pharmacist', 'merchant', 'other_business'))");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE business_profiles DROP CONSTRAINT IF EXISTS business_profiles_business_type_check');
        DB::statement("ALTER TABLE business_profiles ADD CONSTRAINT business_profiles_business_type_check CHECK (business_type IN ('pharmacist', 'merchant'))");

        if (Schema::hasColumn('users', 'remember_token')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropRememberToken();
            });
        }
    }
};
