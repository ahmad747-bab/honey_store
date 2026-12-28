<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Store\Contracts\AuthService;
use App\Services\Store\Contracts\VerificationCodes;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * إنشاء حساب من تطبيق HoneyFlow (نفس جدول حسابات الموقع)، والدخول فوراً متل الموقع.
 * إذا تفعّلت رموز التأكيد (STORE_AUTH_CODES) يطلب التطبيق رمزاً من 6 أرقام قبل الدخول، والرمز يعمل فقط لحساب أُنشئ من التطبيق قبل قليل، فلا يفتح أحد حساباً موجوداً بمعرفة بريده.
 */
class AppSignup
{
    private const PURPOSE = VerificationCodes::PURPOSE_APP_SIGNUP;
    private const PENDING_MINUTES = 30;

    public function __construct(private readonly AuthService $auth, private readonly VerificationCodes $codes)
    {
    }

    public function needsCode(): bool
    {
        return (bool) config('store.auth_codes.enabled');
    }

    /** @param array{accountType:string, fullName:string, email:string, phone:string, password:string} $data الهاتف بصيغة 09xxxxxxxx */
    public function register(array $data): User
    {
        [$first, $last] = array_pad(preg_split('/\s+/u', trim($data['fullName']), 2), 2, '');

        try {
            $user = $this->auth->register([
                'first_name' => mb_substr($first, 0, 100),
                'last_name'  => mb_substr($last, 0, 100),
                'email'      => $this->email($data['email']),
                'phone'      => $data['phone'],
                'password'   => $data['password'],
                // التاجر والصيدلي: الحساب ينتظر الموافقة، وباقي بياناته من شاشة "التسجيل المهني"
                ...($data['accountType'] === 'customer' ? [] : ['account_category' => 'business', 'business_role' => $data['accountType'], 'business_name' => '']),
            ]);
        } catch (ValidationException|UniqueConstraintViolationException) {
            throw new AppError('EMAIL_ALREADY_REGISTERED', 409);
        }
        if ($this->needsCode()) {
            Cache::put($this->key($user->email), $user->id, now()->addMinutes(self::PENDING_MINUTES));
        }

        return $user;
    }

    /** بيانات الرمز كما يعرضها التطبيق، أو null إذا لا يوجد تسجيل بانتظار التأكيد */
    public function sendCode(string $email): ?array
    {
        $email = $this->email($email);
        if (! Cache::has($this->key($email))) {
            return null;
        }

        $this->wait($email, self::PURPOSE);

        return $this->delivery($email, $this->codes->issue($email, self::PURPOSE));
    }

    /** رمز جديد كل دقيقة، حتى لا يصير التخمين أسهل من رمز لرمز */
    public function wait(string $email, string $purpose): void
    {
        if ($this->codes->secondsUntilResend($email, $purpose) > 0) {
            throw new AppError('RATE_LIMITED', 429, __('محاولات كثيرة. يرجى الانتظار دقيقة ثم المحاولة مجدداً.'));
        }
    }

    /** بيانات إرسال الرمز بالشكل الذي تعرضه شاشة الرمز في التطبيق */
    public function delivery(string $email, array $issued): array
    {
        [$name, $domain] = explode('@', $email, 2);

        return [
            'channel'           => 'email',
            'maskedDestination' => mb_substr($name, 0, 1) . '•••@' . $domain,
            'expiresAt'         => now()->addSeconds($issued['expires_in'])->toIso8601ZuluString(),
            'deliveryMode'      => $issued['dev_code'] !== null ? 'development' : 'sent',
            ...($issued['dev_code'] !== null ? ['developmentCode' => $issued['dev_code']] : []),
        ];
    }

    public function confirm(string $email, string $code): User
    {
        $email = $this->email($email);
        $user = User::find(Cache::get($this->key($email))) ?? throw new AppError('VERIFICATION_CODE_EXPIRED', 410);

        $this->check($this->codes->verify($email, self::PURPOSE, $code));
        Cache::forget($this->key($email));
        $this->auth->markEmailVerified($user);

        return $user;
    }

    /** نتيجة التحقق من الرمز كخطأ يفهمه التطبيق */
    public function check(string $result): void
    {
        match ($result) {
            VerificationCodes::OK       => null,
            VerificationCodes::INVALID  => throw new AppError('INVALID_VERIFICATION_CODE', 400),
            VerificationCodes::TOO_MANY => throw new AppError('VERIFICATION_ATTEMPTS_EXCEEDED', 410),
            default                     => throw new AppError('VERIFICATION_CODE_EXPIRED', 410),
        };
    }

    private function email(string $email): string
    {
        return Str::lower(trim($email));
    }

    private function key(string $email): string
    {
        return 'app-signup:' . sha1($email);
    }
}
