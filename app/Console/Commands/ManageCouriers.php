<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\Admin\AdminCouriers;
use App\Services\MobileApp\AppCourier;
use Illuminate\Console\Command;

/**
 * المندوبون من سطر الأوامر (ونفس الشيء من لوحة الإدارة):
 *
 *   php artisan store:courier                                          ← عرض المندوبين
 *   php artisan store:courier someone@mail.com --name="..." --phone=09… ← حساب مندوب جديد (يُطلب منك كتابة كلمة المرور)
 *   php artisan store:courier someone@mail.com --order=61              ← تعيينه لطلب (يظهر فوراً في تطبيقه)
 */
class ManageCouriers extends Command
{
    protected $signature = 'store:courier {email? : بريد المندوب} {--order= : رقم الطلب لتعيينه} {--name= : اسم المندوب الجديد} {--phone= : هاتفه} {--password= : كلمة المرور (تُطلب إن لم تُكتب)}';

    protected $description = 'إنشاء مندوب توصيل وتعيينه للطلبات';

    public function handle(AppCourier $couriers): int
    {
        if (! $email = $this->argument('email')) {
            $this->table(['email', 'name', 'phone'], User::where('role', 'courier')->get()->map(fn ($u) => [$u->email, $u->full_name, $u->phone])->all());

            return self::SUCCESS;
        }

        $courier = User::whereRaw('lower(email) = ?', [mb_strtolower($email)])->first();
        if ($order = $this->option('order')) {
            if (! $courier || ! $couriers->assign((int) $order, $courier)) {
                $this->error('لم يتم التعيين: تأكد من بريد المندوب ورقم الطلب، وأن الطلب غير مُسلَّم أو ملغى.');

                return self::FAILURE;
            }
            $this->info("✔ الطلب #{$order} صار مع {$courier->full_name}");

            return self::SUCCESS;
        }

        if ($courier) {
            $this->error('هذا البريد مستعمل من قبل.');

            return self::FAILURE;
        }
        app(AdminCouriers::class)->create([
            'name' => $this->option('name') ?: 'مندوب التوصيل', 'phone' => $this->option('phone'), 'email' => $email,
            'password' => $this->option('password') ?: $this->secret('كلمة المرور'),
        ]);
        $this->info("✔ أُنشئ حساب المندوب {$email}");

        return self::SUCCESS;
    }
}
