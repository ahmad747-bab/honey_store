<?php

namespace App\Services\MobileApp;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** طلب حساب تاجر أو صيدلي من التطبيق، مع رفع الرخصة. الموافقة من المتجر: store:business */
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
        $details = $profile?->application;
        if ($details !== null) {
            // حساب من الموقع رفع رخصته من التطبيق بدون نموذج الطلب: البيانات الناقصة من حسابه
            $details += [
                'fullName' => $account['fullName'], 'email' => $account['email'], 'phone' => $account['phone'], 'city' => $account['city'],
                'detailedAddress' => '', 'submittedAt' => $details['license']['submittedAt'] ?? $account['createdAt'],
            ];
        }

        return [
            'user'        => $account,
            'application' => $profile === null || $details === null ? null : [
                'accountType'     => $this->type($profile),
                'fullName'        => $details['fullName'],
                'email'           => $details['email'],
                'phone'           => $details['phone'],
                'businessName'    => $profile->business_name,
                'city'            => $details['city'],
                'detailedAddress' => $details['detailedAddress'],
                'additionalInfo'  => $details['additionalInfo'] ?? null,
                'approvalStatus'  => $profile->approval_status,
                'submittedAt'     => $details['submittedAt'],
                'reviewedAt'      => $profile->approval_status === 'pending' ? null : $profile->approved_at?->toIso8601ZuluString(),
                'reviewNotes'     => null,
                'reviewHistory'   => [],
            ],
            'nextStep'    => match (true) {
                $profile === null || $details === null                                  => 'none',
                $profile->isPharmacist() && $profile->license_document_url === null      => 'pharmacist_license_upload',
                default                                                                  => 'verification_status',
            },
        ];
    }

    public function submit(User $user, array $data): array
    {
        DB::transaction(function () use ($user, $data) {
            $profile = BusinessProfile::where('user_id', $user->id)->lockForUpdate()->first();
            if ($profile?->isApproved()) {
                throw new AppError('APPLICATION_ALREADY_APPROVED', 409, __('حسابك التجاري معتمد من قبل.'));
            }

            $values = [
                'business_type'   => $data['accountType'],
                'business_name'   => $data['businessName'],
                'approval_status' => 'pending',
                'approved_at'     => null,
                'application'     => [
                    ...($profile?->application ?? []),
                    ...array_intersect_key($data, array_flip(['fullName', 'email', 'phone', 'city', 'detailedAddress', 'additionalInfo'])),
                    'submittedAt' => now()->toIso8601ZuluString(),
                ],
            ];
            $profile ? $profile->update($values) : BusinessProfile::create(['user_id' => $user->id] + $values);

            $tier = CustomerTier::where('slug', $data['accountType'])->value('id');
            $user->forceFill(['role' => 'business_customer'] + ($tier ? ['tier_id' => $tier] : []))->save();
        });

        return $this->application($user->unsetRelation('businessProfile'));
    }

    public function license(User $user): array
    {
        $profile = $this->pharmacist($user);
        $file = $profile->application['license'] ?? null;

        return [
            'document'           => $file === null || $profile->license_document_url === null ? null : [
                'id'               => AppId::encode($profile->id),
                'approvalId'       => AppId::encode($profile->id),
                'documentType'     => 'pharmacist_license',
                'originalFilename' => $file['name'],
                'mimeType'         => $file['mime'],
                'fileSizeBytes'    => $file['size'],
                'reviewStatus'     => ['approved' => 'approved', 'rejected' => 'rejected'][$profile->approval_status] ?? 'submitted',
                'reviewNotes'      => null,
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
        $profile = $this->pharmacist($user);
        if ($profile->isApproved()) {
            throw new AppError('APPLICATION_ALREADY_APPROVED', 409, __('حسابك التجاري معتمد من قبل.'));
        }
        if ($file === null || ! $file->isValid() || ! in_array($file->getMimeType(), self::MIME_TYPES, true)) {
            throw new AppError('INVALID_FILE_TYPE', 400, __('ارفع الرخصة كملف PDF أو صورة JPG أو PNG.'));
        }
        if ($file->getSize() > self::MAX_FILE_BYTES) {
            throw new AppError('FILE_TOO_LARGE', 413, __('حجم الملف أكبر من 10 ميغابايت.'));
        }

        $profile->update([
            'license_document_url' => $file->store('licenses', 'local'),
            'approval_status'      => 'pending',
            'application'          => [...($profile->application ?? []), 'license' => [
                'name' => mb_substr($file->getClientOriginalName(), 0, 200), 'mime' => $file->getMimeType(), 'size' => $file->getSize(),
                'submittedAt' => now()->toIso8601ZuluString(),
            ]],
        ]);

        return $this->license($user->unsetRelation('businessProfile'));
    }

    private function pharmacist(User $user): BusinessProfile
    {
        $profile = $this->profile($user);

        return $profile?->isPharmacist() ? $profile : throw new AppError('FORBIDDEN', 403, __('رفع الرخصة خاص بحسابات الصيادلة.'));
    }

    private function profile(User $user): ?BusinessProfile
    {
        return BusinessProfile::where('user_id', $user->id)->first();
    }

    private function type(BusinessProfile $profile): string
    {
        return $profile->isPharmacist() ? 'pharmacist' : 'merchant';
    }
}
