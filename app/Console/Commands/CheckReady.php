<?php

namespace App\Console\Commands;

use App\Models\Offer;
use App\Models\Product;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

/**
 * هل المتجر جاهز للبيع الحقيقي؟ يشغَّل على السيرفر قبل الافتتاح. ✘ يجب إصلاحه، ! يستحق نظرة.
 *
 * php artisan store:ready
 */
class CheckReady extends Command
{
    protected $signature = 'store:ready';

    protected $description = 'فحص جاهزية السيرفر والمتجر قبل الافتتاح';

    public function handle(): int
    {
        $backups = File::isDirectory($folder = (string) config('store.backup.path')) ? File::directories($folder) : [];
        $newest = collect($backups)->filter(fn ($dir) => preg_match('/^honey-store-\d{4}-/', basename($dir)) === 1)->map(fn ($dir) => File::lastModified($dir))->max();
        $uploads = min(array_map(ini_parse_quantity(...), [ini_get('upload_max_filesize'), ini_get('post_max_size')]));

        $must = [
            'وضع التشغيل production'                         => app()->environment('production'),
            'تفاصيل الأخطاء مخفية (APP_DEBUG=false)'          => ! config('app.debug'),
            'مفتاح الموقع موجود (APP_KEY)'                     => filled(config('app.key')),
            'عنوان الموقع HTTPS (APP_URL)'                    => str_starts_with((string) config('app.url'), 'https://'),
            'رابط المورد والمندوب على نفس العنوان (STORE_PUBLIC_URL)' => str_starts_with((string) config('store.public_url'), 'https://') && ! str_contains((string) config('store.public_url'), 'ngrok'),
            'الجلسة عبر HTTPS فقط (SESSION_SECURE_COOKIE)'    => (bool) config('session.secure'),
            'الإيميل يُرسل فعلاً (MAIL_MAILER)'                => ! in_array(config('mail.default'), ['log', 'array'], true),
            'يوجد أدمن، ولا حسابات تجربة'                      => User::where('role', 'admin')->where('is_active', true)->exists() && ! User::where('email', 'like', '%@honey.demo')->exists(),
            'رسوم التوصيل محفوظة من اللوحة'                    => StoreSetting::where('name', 'delivery_fees')->exists(),
            'حساب شام كاش موجود'                              => StoreSetting::where('name', 'sham_cash')->exists(),
            'المجلدات قابلة للكتابة'                           => is_writable(storage_path('app/private')) && is_writable(storage_path('framework/views')) && is_writable(storage_path('logs')),
            'صور حتى 10 ميغا مقبولة'                           => $uploads === 0 || $uploads >= 10 * 1024 * 1024,
            'نسخة احتياطية خلال آخر يومين'                     => $newest !== null && $newest > now()->subDays(2)->timestamp,
        ];
        $look = [
            'المساعد الذكي له مفتاح (LLM_API_KEY)'             => filled(config('services.llm.key')),
            'مفاتيح الإشعارات موجودة (WEB_PUSH)'               => filled(config('services.web_push.public')) && filled(config('services.web_push.private')),
            'تأكيد الإيميل للحسابات الجديدة (STORE_AUTH_CODES)' => (bool) config('store.auth_codes.enabled'),
            'يوجد عرض شغّال'                                  => Offer::where('is_active', true)->where('starts_at', '<=', now())->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))->exists(),
            'لكل المنتجات الظاهرة صورة'                        => ! Product::active()->whereNull('image_url')->exists(),
            'نسخة الويب من التطبيق موجودة (public/m)'          => is_file(public_path('m/index.html')),
        ];

        foreach ($must as $name => $ok) {
            $this->line($ok ? "<info>✔</info> {$name}" : "<error>✘</error> {$name}");
        }
        foreach ($look as $name => $ok) {
            $this->line($ok ? "<info>✔</info> {$name}" : "<comment>!</comment> {$name}");
        }

        $left = count(array_filter($must, fn ($ok) => ! $ok));
        $left === 0 ? $this->info('جاهز للافتتاح.') : $this->error("باقي {$left} قبل الافتتاح.");

        return $left === 0 ? self::SUCCESS : self::FAILURE;
    }
}
