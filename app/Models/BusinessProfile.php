<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\UploadedFile;

class BusinessProfile extends Model
{
    // جدول business_profiles يحتوي created_at فقط
    public const UPDATED_AT = null;

    protected $table = 'business_profiles';

    protected $fillable = [
        'user_id',
        'business_type',
        'business_name',
        'reference_number',   // رقم قيد النقابة للصيدلي، السجل التجاري للتاجر، أو أي مرجع للنشاط الآخر
        'activity',
        'license_document_url',
        'application',
        'approval_status',
        'approved_by',
        'approved_at',
        'review_note',
        'info_requested_at',
        'reviews',
        'discount_percent',   // خصم خاص لهذا الحساب، فارغ = النسبة العادية لنوعه
    ];

    protected function casts(): array
    {
        return [
            'approved_at' => 'datetime',
            'application' => 'array', // تفاصيل طلب التطبيق وبيانات ملف الرخصة
            'info_requested_at' => 'datetime',
            'reviews' => 'array',     // سجل القرارات والردود
            'created_at'  => 'datetime',
            'discount_percent' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    /** سجّل من التطبيق كتاجر أو صيدلي ولسا ما عبّى بيانات نشاطه: مو طلب بعد، فلا يظهر للأدمن */
    public function isUnfinished(): bool
    {
        return trim((string) $this->business_name) === '';
    }

    /** الطلبات المكتملة فقط، وهي التي تصل للأدمن */
    public function scopeSent(Builder $query): Builder
    {
        return $query->where('business_name', '<>', '');
    }

    /** المتجر طلب معلومات وينتظر رد صاحب الحساب */
    public function needsReply(): bool
    {
        return $this->approval_status === 'pending' && $this->info_requested_at !== null;
    }

    /** يضيف سطراً لسجل المراجعة. $decision: approved | rejected | withdrawn | info | reply | discount */
    public function logReview(string $decision, ?string $note, ?User $by = null): static
    {
        $this->reviews = [...($this->reviews ?? []), ['decision' => $decision, 'note' => $note, 'by' => $by?->id, 'at' => now()->toIso8601ZuluString()]];

        return $this;
    }

    /** صاحب الحساب عدّل ملفه أو رد: يرجع الملف لقائمة انتظار القرار */
    public function backToReview(): static
    {
        return $this->fill(['approval_status' => 'pending', 'approved_at' => null, 'approved_by' => null, 'info_requested_at' => null, 'review_note' => null]);
    }

    /** يحفظ ملف الرخصة في مجلد خاص (storage/app/private/licenses) لا يفتحه رابط عام */
    public function attachLicense(UploadedFile $file): static
    {
        return $this->fill([
            'license_document_url' => $file->store('licenses', 'local'),
            'application'          => [...($this->application ?? []), 'license' => [
                'name' => mb_substr($file->getClientOriginalName(), 0, 200), 'mime' => $file->getMimeType(), 'size' => $file->getSize(),
                'submittedAt' => now()->toIso8601ZuluString(),
            ]],
        ]);
    }

    /** اسم الرقم الرسمي حسب نوع الحساب */
    public function referenceLabel(): string
    {
        return ['pharmacist' => 'رقم القيد بالنقابة', 'merchant' => 'رقم السجل التجاري'][$this->business_type] ?? 'رقم الترخيص أو المرجع';
    }

    public function isApproved(): bool
    {
        return $this->approval_status === 'approved';
    }

    /** النسبة العادية لنوع النشاط (صيدلي، تاجر...) */
    public function standardPercent(): int
    {
        return (int) round(100 * (float) config("store.business_discounts.{$this->business_type}", 0));
    }

    /** خصم هذا الحساب: نسبته الخاصة إن حدّدها الأدمن، وإلا النسبة العادية */
    public function discountPercent(): int
    {
        return $this->discount_percent ?? $this->standardPercent();
    }

    /** معتمد وله خصم فعلاً. خصم 0% = أسعار الزبون العادي */
    public function hasTradePrices(): bool
    {
        return $this->isApproved() && $this->discountPercent() > 0;
    }

    public function isMerchant(): bool
    {
        return $this->business_type === 'merchant';
    }

    public function isPharmacist(): bool
    {
        return $this->business_type === 'pharmacist';
    }

    public function typeLabel(): string
    {
        return match ($this->business_type) {
            'merchant'   => 'تاجر',
            'pharmacist' => 'صيدلي',
            default      => 'حساب تجاري',
        };
    }
}
