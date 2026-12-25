<?php

namespace App\Console\Commands;

use App\Models\CustomerTier;
use App\Models\User;
use Illuminate\Console\Command;

/**
 * حسابات لوحة الإدارة:
 *
 *   php artisan store:admin                                          ← عرض الأدمن الحاليين
 *   php artisan store:admin someone@mail.com --name="..." --phone=09… ← حساب أدمن جديد (تُطلب كلمة المرور)
 *   php artisan store:admin someone@mail.com                          ← تحويل حساب موجود إلى أدمن (بعد التأكيد)
 */
class ManageAdmins extends Command
{
    protected $signature = 'store:admin {email? : بريد الأدمن} {--name= : الاسم للحساب الجديد} {--phone= : الهاتف} {--password= : كلمة المرور (تُطلب إن لم تُكتب)}';

    protected $description = 'عرض حسابات الأدمن أو إضافة أدمن للوحة الإدارة';

    public function handle(): int
    {
        if (! $email = $this->argument('email')) {
            $this->table(['email', 'name'], User::where('role', 'admin')->get()->map(fn ($u) => [$u->email, $u->full_name])->all());

            return self::SUCCESS;
        }

        if ($user = User::whereRaw('lower(email) = ?', [mb_strtolower($email)])->first()) {
            if (! $user->isAdmin() && ! $this->confirm("الحساب {$user->full_name} موجود. تحويله إلى أدمن؟")) {
                return self::FAILURE;
            }
            $user->update(['role' => 'admin']);
            $this->info("✔ {$email} صار أدمن");

            return self::SUCCESS;
        }

        [$first, $last] = array_pad(explode(' ', (string) ($this->option('name') ?: 'مدير المتجر'), 2), 2, '');
        User::create([
            'tier_id' => CustomerTier::orderBy('id')->value('id'), 'first_name' => $first, 'last_name' => $last, 'email' => mb_strtolower($email),
            'phone' => (string) $this->option('phone'), 'password' => $this->option('password') ?: $this->secret('كلمة المرور'), 'role' => 'admin', 'is_active' => true,
        ]);
        $this->info("✔ أُنشئ حساب الأدمن {$email}");

        return self::SUCCESS;
    }
}
