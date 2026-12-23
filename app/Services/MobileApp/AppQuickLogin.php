<?php

namespace App\Services\MobileApp;

use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * الدخول بالبصمة: الجهاز يحفظ مفتاحاً خاصاً به بعد أول دخول بكلمة السر، ولا يرسله إلا بعد نجاح البصمة.
 * البصمة نفسها لا تخرج من الموبايل، والمفتاح لا يفتح أي صفحة وحده (AppServiceProvider): فقط يُبدَّل بجلسة جديدة.
 */
class AppQuickLogin
{
    public const NAME = 'honeyflow-quick-login';

    public function enable(User $user): string
    {
        return $user->createToken(self::NAME, [self::NAME])->plainTextToken;
    }

    public function user(string $key): User
    {
        $token = $this->find($key);
        $user = $token?->tokenable;
        if (! $user instanceof User) {
            throw new AppError('QUICK_LOGIN_EXPIRED', 401, __('ادخل بكلمة السر مرة، وفعّل البصمة من جديد.'));
        }
        if (! $user->is_active) {
            throw new AppError('ACCOUNT_SUSPENDED', 403);
        }
        $token->forceFill(['last_used_at' => now()])->save();

        return $user;
    }

    public function disable(string $key): void
    {
        $this->find($key)?->delete();
    }

    /** بعد تغيير كلمة السر: كل الأجهزة تفعّل البصمة من جديد */
    public static function forgetAll(User $user): void
    {
        $user->tokens()->where('name', self::NAME)->delete();
    }

    private function find(string $key): ?PersonalAccessToken
    {
        $token = PersonalAccessToken::findToken($key);

        return $token?->name === self::NAME ? $token : null;
    }
}
