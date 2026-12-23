<?php

namespace App\Console\Commands;

use App\Models\AppDevice;
use App\Models\User;
use App\Services\MobileApp\AppPush;
use App\Services\MobileApp\WebPush;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

/**
 * إشعارات التطبيق وهو مغلق:
 *
 *   php artisan store:push keys                    ← إنشاء مفاتيح المتجر وحفظها في .env (مرة واحدة)
 *   php artisan store:push devices                 ← الأجهزة المشتركة
 *   php artisan store:push test someone@mail.com   ← إشعار تجربة
 *   php artisan store:push reminders               ← "قرّب يخلص عسلك" لمن حان وقته (يومياً مع schedule:work)
 */
class ManageAppPush extends Command
{
    protected $signature = 'store:push {action : keys أو devices أو test أو reminders} {email? : بريد الزبون للتجربة}';

    protected $description = 'إشعارات التطبيق: المفاتيح والأجهزة والتجربة والتذكيرات';

    public function handle(AppPush $push): int
    {
        return match ($this->argument('action')) {
            'keys'      => $this->keys(),
            'devices'   => $this->devices(),
            'test'      => $this->sendTest($push),
            'reminders' => $this->reminders($push),
            default     => $this->invalid(),
        };
    }

    private function keys(): int
    {
        if (config('services.web_push.private')) {
            $this->warn('المفاتيح موجودة. تغييرها يوقف الإشعارات عن كل الأجهزة المشتركة، فلم يتغيّر شيء.');

            return self::SUCCESS;
        }
        $keys = WebPush::keys();
        file_put_contents(
            $this->laravel->environmentFilePath(),
            "\n# إشعارات التطبيق (Web Push)\nWEB_PUSH_PUBLIC_KEY={$keys['public']}\nWEB_PUSH_PRIVATE_KEY={$keys['private']}\n",
            FILE_APPEND,
        );
        $this->info('✔ حُفظت المفاتيح في .env');

        return self::SUCCESS;
    }

    private function devices(): int
    {
        $this->table(['#', 'user', 'channel', 'locale', 'since'], AppDevice::orderBy('id')->get()
            ->map(fn (AppDevice $d) => [$d->id, User::whereKey($d->user_id)->value('email'), $d->channel, $d->locale, $d->created_at])->all());

        return self::SUCCESS;
    }

    private function sendTest(AppPush $push): int
    {
        $user = User::whereRaw('lower(email) = ?', [mb_strtolower((string) $this->argument('email'))])->first();
        $devices = $user ? AppDevice::where('user_id', $user->id)->get() : collect();
        $sent = $push->send($devices, [
            'id'      => 'test-' . time(), 'type' => 'test', 'relatedEntityType' => null, 'relatedEntityId' => null,
            'titleAr' => 'الإشعارات شغّالة 🐝', 'titleEn' => 'Notifications are on 🐝',
            'bodyAr'  => 'رح نخبرك أول بأول وين صار طلبك.', 'bodyEn' => 'We will tell you where your order is.',
        ]);
        $this->line("وصل إلى {$sent} من {$devices->count()} أجهزة");

        return $sent > 0 ? self::SUCCESS : self::FAILURE;
    }

    /** مرة بالأسبوع على الأكثر لكل نوع */
    private function reminders(AppPush $push): int
    {
        $sent = 0;
        foreach (User::whereIn('id', AppDevice::select('user_id'))->get() as $user) {
            foreach (['jar_low', 'reorder_reminder'] as $type) {
                $key = "app-reminder:{$type}:{$user->id}";
                if (! Cache::has($key) && $count = $push->sendNewest($user, $type)) {
                    Cache::put($key, true, now()->addWeek());
                    $sent += $count;
                }
            }
        }
        $this->info("✔ {$sent}");

        return self::SUCCESS;
    }

    private function invalid(): int
    {
        $this->error('اختر: keys أو devices أو test أو reminders');

        return self::FAILURE;
    }
}
