<?php

namespace App\Services\MobileApp;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** طلب حساب تاجر أو صيدلي من التطبيق، مع رفع الرخصة. القرار من لوحة الإدارة: Admin\AdminBusiness */
class AppBusiness
{
    public const MAX_FILE_BYTES = 10 * 1024 * 1024;
    public const MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

    public function __construct(private readonly AppAccount $account)
    {
    }

    public function application(User $user): array
    {
        $profile = $this->profile($user);
        $account = $this->account->publicUser($user);
        // حساب تجاري من الموقع ما مرّ بنموذج التطبيق: البيانات الناقصة من حسابه
        $profile = $profile?->isUnfinished() ? null : $profile;   // لسا ما بعت بيانات نشاطه: التطبيق يفتح له النموذج
        $details = $profile?->application ?? [];
        $details += [
            'fullName' => $account['fullName'], 'email' => $account['email'], 'phone' => $account['phone'], 'city' => $account['city'],
            'detailedAddress' => '', 'submittedAt' => $details['license']['submittedAt'] ?? $account['createdAt'],
        ];

        return [
            'user'        => $account,
            'application' => $profile === null ? null : [
                'accountType'     => $this->type($profile),
                'fullName'        => $details['fullName'],
                'email'           => $details['email'],
                'phone'           => $details['phone'],
                'businessName'    => $profile->business_name,
                'referenceNumber' => $profile->reference_number,
                'city'            => $details['city'],
                'detailedAddress' => $details['detailedAddress'],
                'additionalInfo'  => $details['additionalInfo'] ?? null,
                'approvalStatus'  => $profile->approval_status,
                'submittedAt'     => $details['submittedAt'],
                'reviewedAt'      => $profile->approval_status === 'pending' ? null : $profile->approved_at?->toIso8601ZuluString(),
                'reviewNotes'     => $profile->review_note,
                'needsReply'      => $profile->needsReply(),
                'hasDocument'     => $profile->license_document_url !== null,
                'reviewHistory'   => $this->history($profile),
            ],
            'nextStep'    => match (true) {
                $profile === null                                                    => 'none',
                $profile->isPharmacist() && ! $profile->isApproved() && $profile->license_document_url === null => 'pharmacist_license_upload',
                default                                                              => 'verification_status',
            },
        ];
    }

    /** الطلب كامل دفعة وحدة: البيانات والرقم الرسمي وصورة الوثيقة، فلا يصل للأدمن ملف ناقص */
    public function submit(User $user, array $data, ?UploadedFile $document = null): array
    {
        // المندوب والأدمن حساباتهم للشغل: لو صار الحساب تجارياً لراحت صلاحيتهم
        if (in_array($user->role, ['courier', 'admin'], true)) {
            throw new AppError('STAFF_ACCOUNT', 403, __('هذا حساب عمل في المتجر. للحساب التجاري أنشئ حساباً جديداً.'));
        }
        if ($document !== null) {
            $this->checkFile($document);
        }
        DB::transaction(function () use ($user, $data, $document) {
            $profile = BusinessProfile::where('user_id', $user->id)->lockForUpdate()->first();
            if ($profile?->isApproved()) {
                throw new AppError('APPLICATION_ALREADY_APPROVED', 409, __('حسابك التجاري معتمد من قبل.'));
            }

            if ($data['accountType'] === 'pharmacist' && $document === null && ! $profile?->license_document_url) {
                throw new AppError('DOCUMENT_REQUIRED', 400, __('صورة رخصة الصيدلية مطلوبة لمراجعة حسابك.'));
            }

            $reply = (bool) $profile?->needsReply();
            $values = [
                'business_type'    => $data['accountType'],
                'business_name'    => trim($data['businessName']),
                'reference_number' => trim($data['referenceNumber']),
                'application'     => [
                    ...($profile?->application ?? []),
                    ...array_intersect_key($data, array_flip(['fullName', 'email', 'phone', 'city', 'detailedAddress', 'additionalInfo'])),
                    'submittedAt' => now()->toIso8601ZuluString(),
                ],
            ];
            $profile = ($profile ?? new BusinessProfile(['user_id' => $user->id]))->fill($values)->backToReview();
            if ($document !== null) {
                $profile->attachLicense($document);
            }
            if ($reply) {
                $profile->logReview('reply', trim((string) ($data['additionalInfo'] ?? '')) ?: null, $user);
            }
            $profile->save();

            $tier = CustomerTier::where('slug', $data['accountType'])->value('id');
            $user->forceFill(['role' => 'business_customer'] + ($tier ? ['tier_id' => $tier] : []))->save();
        });

        return $this->application($user->unsetRelation('businessProfile'));
    }

    public function license(User $user): array
    {
        $profile = $this->business($user);
        $file = $profile->application['license'] ?? null;

        return [
            'document'           => $file === null || $profile->license_document_url === null ? null : [
                'id'               => AppId::encode($profile->id),
                'approvalId'       => AppId::encode($profile->id),
                'documentType'     => $profile->isPharmacist() ? 'pharmacist_license' : 'commercial_register',
                'originalFilename' => $file['name'],
                'mimeType'         => $file['mime'],
                'fileSizeBytes'    => $file['size'],
                'reviewStatus'     => ['approved' => 'approved', 'rejected' => 'rejected'][$profile->approval_status] ?? 'submitted',
                'reviewNotes'      => $profile->review_note,
                'reviewedAt'       => $profile->approval_status === 'pending' ? null : $profile->approved_at?->toIso8601ZuluString(),
                'submittedAt'      => $file['submittedAt'],
            ],
            'historyCount'       => $file === null ? 0 : 1,
            'approvalStatus'     => $profile->approval_status,
            'professionalAccess' => $profile->isApproved(),
            'maxFileSizeBytes'   => self::MAX_FILE_BYTES,
            'allowedMimeTypes'   => self::MIME_TYPES,
            'storageProvider'    => 'local',
            'storageConfigured'  => true,
            'canUpload'          => ! $profile->isApproved(),
        ];
    }

    /** الملف يُحفظ في مجلد خاص (storage/app/private/licenses) لا يفتحه رابط */
    public function saveLicense(User $user, ?UploadedFile $file): array
    {
        $profile = $this->business($user);
        if ($profile->isApproved()) {
            throw new AppError('APPLICATION_ALREADY_APPROVED', 409, __('حسابك التجاري معتمد من قبل.'));
        }
        $this->checkFile($file);

        $profile->attachLicense($file)->backToReview()->save();

        return $this->license($user->unsetRelation('businessProfile'));
    }

    private function checkFile(?UploadedFile $file): void
    {
        if ($file === null || ! $file->isValid() || ! in_array($file->getMimeType(), self::MIME_TYPES, true)) {
            throw new AppError('INVALID_FILE_TYPE', 400, __('ارفع الرخصة كملف PDF أو صورة JPG أو PNG.'));
        }
        if ($file->getSize() > self::MAX_FILE_BYTES) {
            throw new AppError('FILE_TOO_LARGE', 413, __('حجم الملف أكبر من 10 ميغابايت.'));
        }
    }

    private function business(User $user): BusinessProfile
    {
        return $this->profile($user) ?? throw new AppError('FORBIDDEN', 403, __('رفع الوثيقة خاص بحسابات التجار والصيادلة.'));
    }

    private function profile(User $user): ?BusinessProfile
    {
        return BusinessProfile::where('user_id', $user->id)->first();
    }

    /** قرارات المتجر كما يعرضها التطبيق (الأحدث أولاً). ردود صاحب الحساب لا تدخل */
    private function history(BusinessProfile $profile): array
    {
        $as = ['approved' => 'approved', 'rejected' => 'rejected', 'withdrawn' => 'rejected', 'info' => 'pending'];

        return collect($profile->reviews ?? [])->filter(fn (array $r) => isset($as[$r['decision']]))->reverse()
            ->map(fn (array $r) => ['decision' => $as[$r['decision']], 'reviewNotes' => (string) $r['note'], 'reviewedAt' => $r['at']])->values()->all();
    }

    private function type(BusinessProfile $profile): string
    {
        return $profile->isPharmacist() ? 'pharmacist' : 'merchant';
    }
}
