<?php

namespace App\Console\Commands;

use App\Models\BusinessProfile;
use App\Models\User;
use Illuminate\Console\Command;

/**
 * اعتماد الحسابات التجارية (صيدلي / تاجر) من سطر الأوامر إلى أن تُبنى لوحة الإدارة.
 *
 *   php artisan store:business                         ← عرض كل الحسابات التجارية وحالاتها
 *   php artisan store:business someone@mail.com approve ← اعتماد (يتفعّل الحسم فوراً)
 *   php artisan store:business someone@mail.com reject  ← رفض
 *   php artisan store:business someone@mail.com pending ← إرجاع إلى قيد المراجعة
 */
class ManageBusinessAccounts extends Command
{
    protected $signature = 'store:business
                            {email? : بريد الحساب التجاري}
                            {action? : approve | reject | pending}';

    protected $description = 'عرض الحسابات التجارية (صيدلي/تاجر) واعتمادها أو رفضها';

    private const ACTIONS = [
        'approve' => 'approved',
        'reject'  => 'rejected',
        'pending' => 'pending',
    ];

    public function handle(): int
    {
        $email = $this->argument('email');

        if (! $email) {
            return $this->listAccounts();
        }

        $action = $this->argument('action');
        if (! isset(self::ACTIONS[$action])) {
            $this->error('الإجراء يجب أن يكون: approve أو reject أو pending');

            return self::INVALID;
        }

        $user = User::where('email', $email)->first();
        $profile = $user ? BusinessProfile::where('user_id', $user->id)->first() : null;

        if (! $profile) {
            $this->error("لا يوجد حساب تجاري بالبريد: {$email}");

            return self::FAILURE;
        }

        $before = $profile->approval_status;
        $profile->update(['approval_status' => self::ACTIONS[$action], 'approved_at' => self::ACTIONS[$action] === 'approved' ? now() : null, 'discount_percent' => null]);

        $this->info("✔ {$user->full_name} ({$profile->business_type}): {$before} → {$profile->approval_status}");

        return self::SUCCESS;
    }

    private function listAccounts(): int
    {
        $rows = BusinessProfile::query()
            ->join('users', 'users.id', '=', 'business_profiles.user_id')
            ->orderByRaw("CASE business_profiles.approval_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END")
            ->orderBy('users.created_at', 'desc')
            ->get(['users.email', 'users.first_name', 'users.last_name', 'business_profiles.business_type',
                   'business_profiles.business_name', 'business_profiles.approval_status', 'users.created_at'])
            ->map(fn ($r) => [
                $r->email,
                trim($r->first_name . ' ' . $r->last_name),
                $r->business_type,
                (string) $r->business_name,
                $r->approval_status,
                optional($r->created_at)->format('Y-m-d'),
            ]);

        if ($rows->isEmpty()) {
            $this->line('لا توجد حسابات تجارية بعد.');

            return self::SUCCESS;
        }

        $this->table(['email', 'name', 'type', 'business', 'status', 'joined'], $rows->all());
        $this->line('للاعتماد: php artisan store:business <email> approve');

        return self::SUCCESS;
    }
}
