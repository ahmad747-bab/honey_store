<?php

namespace App\Services\Store\Contracts;

/**
 * رموز التحقق المؤقتة (6 أرقام): تأكيد البريد واستعادة كلمة المرور، للموقع والتطبيق.
 * بعد الربط: تطبيق يستدعي /auth/verification/* و /auth/password-reset/* في API HoneyFlow.
 */
interface VerificationCodes
{
    public const PURPOSE_VERIFY = 'verify_email';
    public const PURPOSE_RESET = 'password_reset';
    public const PURPOSE_APP_SIGNUP = 'app_signup';
    public const PURPOSE_APP_RESET = 'app_reset';

    public const OK = 'ok';
    public const INVALID = 'invalid';
    public const EXPIRED = 'expired';
    public const TOO_MANY = 'too_many';

    /** هل يصل الرمز لصاحبه؟ بإيميل حقيقي، أو على الشاشة وقت التجربة. false = لا نطلب رمزاً لن يراه أحد */
    public function canDeliver(string $purpose): bool;

    /** @return array{dev_code: ?string, expires_in: int} dev_code = الرمز على الشاشة للتجربة (null لمن لا يحق له رؤيته) */
    public function issue(string $email, string $purpose): array;

    /** يبدأ مهلة الانتظار بلا رمز: حساب غير موجود يأخذ نفس الجواب ونفس الانتظار */
    public function hold(string $email, string $purpose): void;

    /** OK | INVALID | EXPIRED | TOO_MANY */
    public function verify(string $email, string $purpose, string $code): string;

    public function hasActiveCode(string $email, string $purpose): bool;

    public function secondsUntilResend(string $email, string $purpose): int;
}
