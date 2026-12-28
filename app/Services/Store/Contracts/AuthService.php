<?php

namespace App\Services\Store\Contracts;

use App\Models\User;

/**
 * الحسابات: الدخول، إنشاء الحساب، استعادة كلمة المرور، تأكيد البريد.
 * (جلسة Laravel تبقى في الكونترولر؛ هذه الطبقة تقرر "من هو المستخدم" فقط.)
 */
interface AuthService
{
    /** $login بريد أو رقم جوال. المستخدم إذا كانت البيانات صحيحة (حتى لو كان الحساب معطّلاً — يقرر الكونترولر)، وإلا null */
    public function verifyCredentials(string $login, string $password): ?User;

    /** ينشئ حساباً (فردي أو تجاري) ويُرجع المستخدم */
    public function register(array $data): User;

    /** هل يمكن إرسال رمز استعادة لهذا البريد: موجود ومفعّل، والأدمن من كمبيوتر المتجر فقط */
    public function canResetPassword(string $email): bool;

    /** يغيّر كلمة المرور بعد التحقق من الرمز، ويخرج من كل الأجهزة. false بنفس شروط canResetPassword */
    public function resetPassword(string $email, string $newPassword): bool;

    public function markEmailVerified(User $user): void;
}
