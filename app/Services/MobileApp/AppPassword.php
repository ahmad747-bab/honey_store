<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\AuthService;
use App\Services\Store\Contracts\VerificationCodes;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/** نسيان وتغيير كلمة المرور من التطبيق (كلمة المرور نفسها للموقع) */
class AppPassword
{
    private const PURPOSE = VerificationCodes::PURPOSE_APP_RESET;
    private const TOKEN_MINUTES = 15;

    public function __construct(
        private readonly AuthService $auth,
        private readonly AccountService $accounts,
        private readonly VerificationCodes $codes,
        private readonly AppAccount $account,
        private readonly AppSignup $signup,
    ) {
    }

    /** بيانات الرمز ليعرضه التطبيق وقت التجربة على كمبيوتر المتجر. غير هيك null، سواء كان الحساب موجوداً أم لا */
    public function sendCode(string $contact): ?array
    {
        if (! $this->codes->canDeliver(self::PURPOSE)) {
            throw new AppError('EMAIL_SENDER_NOT_CONFIGURED', 503, __('استعادة كلمة المرور من هنا غير متاحة حالياً. راسلنا على واتساب لنساعدك.'));
        }
        $email = $this->emailOf($contact) ?? $contact;
        $this->signup->wait($email, self::PURPOSE);
        if (! $this->auth->canResetPassword($email)) {
            $this->codes->hold($email, self::PURPOSE);

            return null;
        }
        $issued = $this->codes->issue($email, self::PURPOSE);

        return $issued['dev_code'] === null ? null : $this->signup->delivery($email, $issued);
    }

    /** الرمز الصحيح يعطي مفتاحاً قصير العمر يُستعمل مرة واحدة في شاشة كلمة المرور الجديدة */
    public function confirm(string $contact, string $code): string
    {
        $email = $this->emailOf($contact) ?? throw new AppError('INVALID_VERIFICATION_CODE', 400);
        $this->signup->check($this->codes->verify($email, self::PURPOSE, $code));

        $token = Str::random(48);
        Cache::put($this->key($token), $email, now()->addMinutes(self::TOKEN_MINUTES));

        return $token;
    }

    public function complete(string $token, string $password): void
    {
        $this->validate($password);
        $email = Cache::pull($this->key($token)) ?? throw new AppError('RESET_TOKEN_EXPIRED', 410);
        if (! $this->auth->resetPassword($email, $password)) {
            throw new AppError('RESET_TOKEN_EXPIRED', 410);
        }
    }

    public function change(User $user, string $current, string $new): void
    {
        $this->validate($new);
        if (! $this->accounts->changePassword($user, $current, $new)) {
            throw new AppError('INVALID_CREDENTIALS', 400, __('كلمة المرور الحالية غير صحيحة.'));
        }
    }

    private function validate(string $password): void
    {
        if (mb_strlen($password) < 8 || mb_strlen($password) > 128) {
            throw new AppError('INVALID_PASSWORD', 400);
        }
    }

    private function emailOf(string $contact): ?string
    {
        $contact = trim($contact);
        if (str_contains($contact, '@')) {
            return Str::lower($contact);
        }
        $phone = $this->account->local($contact);

        return User::whereIn('phone', [$phone, '+963' . ltrim($phone, '0')])->orderBy('id')->value('email');
    }

    private function key(string $token): string
    {
        return 'app-reset:' . sha1($token);
    }
}
