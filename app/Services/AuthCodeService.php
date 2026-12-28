<?php

namespace App\Services;

use App\Services\Store\Contracts\VerificationCodes;
use App\Support\ThisComputer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * رموز التحقق المؤقتة (6 أرقام) لتأكيد البريد واستعادة كلمة المرور.
 *
 * يحاكي سلوك API تطبيق HoneyFlow (/auth/verification/* و /auth/password-reset/*)
 * حتى تبقى الواجهات نفسها بعد الربط، ويتغيّر هذا الصنف فقط إلى استدعاءات API.
 *
 * - الرمز يُخزَّن مُجزّأً (HMAC) وليس نصاً صريحاً.
 * - صلاحيته محدودة وعدد المحاولات محدود، ويُحذف بعد الاستخدام.
 * - رمز كلمة المرور يظهر على الشاشة من كمبيوتر المتجر فقط: من يطلبه من برّا قد لا يكون صاحب الحساب.
 */
class AuthCodeService implements VerificationCodes
{
    // الثوابت (PURPOSE_*, OK, INVALID, EXPIRED, TOO_MANY) معرّفة في الواجهة VerificationCodes

    /** صاحب حساب جديد يؤكد حسابه وهو داخل إليه: رمز التجربة يظهر له أينما كان */
    private const OWN_NEW_ACCOUNT = [self::PURPOSE_VERIFY, self::PURPOSE_APP_SIGNUP];

    public function canDeliver(string $purpose): bool
    {
        return ! in_array(config('mail.default'), ['log', 'array'], true) || $this->showsCode($purpose);
    }

    /**
     * يُصدر رمزاً جديداً (يلغي أي رمز سابق لنفس الغرض).
     *
     * @return array{dev_code: ?string, expires_in: int}
     */
    public function issue(string $email, string $purpose): array
    {
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $ttl = (int) config('store.auth_codes.ttl_minutes', 5) * 60;

        Cache::put($this->key($email, $purpose), [
            'hash'     => $this->hash($code),
            'attempts' => 0,
        ], $ttl);
        $this->hold($email, $purpose);

        $this->deliver($email, $purpose, $code);

        return [
            'dev_code'   => $this->showsCode($purpose) ? $code : null,
            'expires_in' => $ttl,
        ];
    }

    public function hold(string $email, string $purpose): void
    {
        Cache::put($this->cooldownKey($email, $purpose), now()->timestamp, (int) config('store.auth_codes.resend_seconds', 60));
    }

    private function showsCode(string $purpose): bool
    {
        return config('store.auth_codes.show_dev_code') && (in_array($purpose, self::OWN_NEW_ACCOUNT, true) || ThisComputer::opened());
    }

    public function verify(string $email, string $purpose, string $code): string
    {
        $key = $this->key($email, $purpose);
        $entry = Cache::get($key);

        if (! is_array($entry)) {
            return self::EXPIRED;
        }

        if ($entry['attempts'] >= (int) config('store.auth_codes.max_attempts', 5)) {
            Cache::forget($key);

            return self::TOO_MANY;
        }

        if (! hash_equals($entry['hash'], $this->hash(preg_replace('/\D/', '', $code) ?? ''))) {
            $entry['attempts']++;
            // نحافظ على مدة الصلاحية الأصلية تقريباً
            Cache::put($key, $entry, (int) config('store.auth_codes.ttl_minutes', 5) * 60);

            return self::INVALID;
        }

        Cache::forget($key);

        return self::OK;
    }

    public function hasActiveCode(string $email, string $purpose): bool
    {
        return Cache::has($this->key($email, $purpose));
    }

    /** الثواني المتبقية قبل السماح بإعادة الإرسال */
    public function secondsUntilResend(string $email, string $purpose): int
    {
        $sentAt = Cache::get($this->cooldownKey($email, $purpose));
        if (! $sentAt) {
            return 0;
        }

        return max(0, (int) config('store.auth_codes.resend_seconds', 60) - (now()->timestamp - (int) $sentAt));
    }

    /** إخفاء جزء من البريد للعرض: ah***@gmail.com */
    public static function maskEmail(string $email): string
    {
        [$name, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $visible = mb_substr($name, 0, min(2, max(1, mb_strlen($name) - 1)));

        return $visible . str_repeat('•', min(6, max(3, mb_strlen($name) - mb_strlen($visible)))) . '@' . $domain;
    }

    private function deliver(string $email, string $purpose, string $code): void
    {
        $subject = $purpose === self::PURPOSE_RESET
            ? 'رمز استعادة كلمة المرور — عسل إسراء الملكي'
            : 'رمز تأكيد البريد الإلكتروني — عسل إسراء الملكي';

        $body = "رمزك هو: {$code}\nصالح لمدة " . config('store.auth_codes.ttl_minutes', 5) . " دقائق.\n"
            . "إذا لم تطلب هذا الرمز فتجاهل الرسالة.\n\n"
            . "Your code is: {$code}";

        try {
            Mail::raw($body, function ($message) use ($email, $subject) {
                $message->to($email)->subject($subject);
            });
        } catch (\Throwable $e) {
            // فشل الإرسال لا يكشف الرمز ولا يوقف التدفق؛ يُسجّل للمراجعة
            Log::warning('Auth code mail failed: ' . $e->getMessage());
        }
    }

    private function key(string $email, string $purpose): string
    {
        return 'auth-code:' . $purpose . ':' . sha1(Str::lower(trim($email)));
    }

    private function cooldownKey(string $email, string $purpose): string
    {
        return $this->key($email, $purpose) . ':sent';
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
