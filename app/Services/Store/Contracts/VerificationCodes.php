<?php

namespace App\Services\Store\Contracts;

/**
 * رموز التحقق المؤقتة (6 أرقام): تأكيد البريد واستعادة كلمة المرور.
 * بعد الربط: تطبيق يستدعي /auth/verification/* و /auth/password-reset/* في API HoneyFlow.
 */
interface VerificationCodes
{
    public const PURPOSE_VERIFY = 'verify_email';
    public const PURPOSE_RESET = 'password_reset';

    public const OK = 'ok';
    public const INVALID = 'invalid';
    public const EXPIRED = 'expired';
    public const TOO_MANY = 'too_many';

    /** @return array{dev_code: ?string, expires_in: int} */
    public function issue(string $email, string $purpose, int $digits = 6): array;

    /** OK | INVALID | EXPIRED | TOO_MANY */
    public function verify(string $email, string $purpose, string $code): string;

    public function hasActiveCode(string $email, string $purpose): bool;

    public function secondsUntilResend(string $email, string $purpose): int;
}
