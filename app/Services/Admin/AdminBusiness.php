<?php

namespace App\Services\Admin;

use App\Models\BusinessProfile;
use App\Models\CustomerTier;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\MobileApp\AppPush;
use App\Support\Arabic;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * حسابات التجار والصيادلة من جهة الأدمن: ملف كامل قبل القرار، ثم موافقة أو رفض أو طلب معلومة أو سحب.
 * الموافقة تشغّل أسعار الجملة فوراً (ProductVariant::pricing يقرأ approval_status).
 * الخصم: النسبة العادية لنوع النشاط، أو نسبة خاصة يحددها الأدمن لهذا الحساب عند الموافقة أو بعدها.
 * seen = بصمة الملف كما رآه الأدمن: لو عدّل صاحبه بياناته قبل القرار بلحظة يُرفض القرار.
 */
class AdminBusiness
{
    public const STATES = ['pending' => 'بانتظار القرار', 'info' => 'ناطرين رده', 'approved' => 'معتمد', 'rejected' => 'غير معتمد'];

    public const REJECT_REASONS = ['الرقم مو صحيح أو مو موجود', 'صورة الرخصة مو واضحة أو منتهية', 'الاسم بالرخصة غير اسم الحساب', 'النشاط ما إله علاقة ببيع العسل', 'حساب مكرر'];

    /** أعلى خصم خاص يقدر الأدمن يعطيه لحساب */
    public const MAX_PERCENT = 50;

    /** القرار ← الحالات التي يصح منها */
    private const ALLOWED = [
        'approve'  => ['pending', 'info', 'rejected'],
        'reject'   => ['pending', 'info'],
        'ask'      => ['pending', 'info', 'rejected'],
        'withdraw' => ['approved'],
    ];

    /** يُسحب منه مثال السعر الذي يراه الأدمن قبل الموافقة */
    private const SAMPLE_SKU = 'HONEY-05-500';

    public function __construct(private readonly AppPush $push)
    {
    }

    // ===== القراءة =====

    public function page(string $filter = 'all', string $search = '', int $perPage = 20): LengthAwarePaginator
    {
        $query = BusinessProfile::sent()->with('user');
        if (isset(self::STATES[$filter])) {
            $this->in($query, $filter);
        }
        $search = Arabic::digits(trim($search));
        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(fn (Builder $q) => $q->where('business_name', 'ILIKE', $like)->orWhere('reference_number', 'ILIKE', $like)
                ->orWhereHas('user', fn ($u) => $u->whereRaw("(first_name || ' ' || last_name) ILIKE ?", [$like])->orWhere('phone', 'like', $like)->orWhere('email', 'ILIKE', $like)));
        }

        // من ينتظر القرار أولاً، والأقدم انتظاراً في الأعلى
        return $query->orderByRaw("CASE WHEN approval_status = 'pending' AND info_requested_at IS NULL THEN 0 WHEN approval_status = 'pending' THEN 1 WHEN approval_status = 'approved' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE WHEN approval_status = 'pending' THEN id END ASC NULLS LAST")->orderByDesc('approved_at')->orderByDesc('id')
            ->paginate($perPage)->withQueryString()->through(fn (BusinessProfile $p) => $this->row($p));
    }

    /** @return array{all:int, pending:int, info:int, approved:int, rejected:int} */
    public function counts(): array
    {
        $n = DB::selectOne("SELECT COUNT(*) AS all, COUNT(*) FILTER (WHERE approval_status = 'pending' AND info_requested_at IS NULL) AS pending,
            COUNT(*) FILTER (WHERE approval_status = 'pending' AND info_requested_at IS NOT NULL) AS info,
            COUNT(*) FILTER (WHERE approval_status = 'approved') AS approved, COUNT(*) FILTER (WHERE approval_status = 'rejected') AS rejected FROM business_profiles WHERE business_name <> ''");

        return array_map('intval', (array) $n);
    }

    public function find(int $id): ?array
    {
        $profile = BusinessProfile::sent()->with('user.addresses', 'approver')->find($id);
        $user = $profile?->user;
        if (! $user) {
            return null;
        }
        $details = $profile->application ?? [];
        $address = $user->addresses->sortByDesc('is_default')->first();
        $license = $this->license($profile);

        return $this->row($profile) + [
            'seen'      => $this->fingerprint($profile),
            'can'       => array_keys(array_filter(self::ALLOWED, fn ($from) => in_array($this->state($profile), $from, true))),
            'label'     => $profile->referenceLabel(),
            'activity'  => $profile->activity,
            'note'      => $profile->review_note,
            'license'   => $license,
            'email'     => $user->email,
            'verified'  => $user->email_verified_at !== null,
            'whatsapp'  => Arabic::whatsapp($user->phone, "مرحبا {$user->first_name}، معك متجر عسل إسراء الملكي بخصوص حسابك التجاري «{$profile->business_name}»"),
            'address'   => implode('، ', array_filter([isset($details['city']) ? config("store.cities.{$details['city']}.ar", $details['city']) : $address?->city, ...(isset($details['detailedAddress']) ? [$details['detailedAddress']] : [$address?->area, $address?->street_address])])),
            'extra'     => $details['additionalInfo'] ?? null,
            'source'    => isset($details['submittedAt']) ? 'التطبيق' : 'الموقع',
            'joined'    => Arabic::date($user->created_at),
            'orders'    => $this->orders($user),
            'effect'    => $this->effect($profile, $user, $profile->discount_percent),
            'checks'    => $this->checks($profile, $user, $license),
            'history'   => $this->history($profile),
        ];
    }

    /** ملف الرخصة الخاص: للأدمن فقط */
    public function licenseFile(int $id): ?StreamedResponse
    {
        $profile = BusinessProfile::find($id);
        $license = $profile ? $this->license($profile) : null;

        return $license === null ? null : Storage::disk('local')->response($profile->license_document_url, null, [
            'Content-Type' => $license['mime'], 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store',
        ], 'inline');
    }

    private function row(BusinessProfile $profile): array
    {
        $state = $this->state($profile);

        return [
            'id'        => $profile->id,
            'business'  => $profile->business_name,
            'person'    => $profile->user?->full_name ?: 'حساب محذوف',
            'phone'     => (string) $profile->user?->phone,
            'type'      => $profile->business_type === 'other_business' ? 'نشاط تاني' : $profile->typeLabel(),
            'number'    => $profile->reference_number,
            'state'     => $state,
            'stateText' => self::STATES[$state],
            'special'   => $state === 'approved' ? $profile->discount_percent : null,   // نسبته الخاصة، null = النسبة العادية
            'when'      => match ($state) {
                'approved', 'rejected' => Arabic::ago($profile->approved_at),
                'info'                 => Arabic::ago($profile->info_requested_at),
                default                => Arabic::ago($profile->created_at),
            },
        ];
    }

    private function state(BusinessProfile $profile): string
    {
        return $profile->needsReply() ? 'info' : $profile->approval_status;
    }

    private function in(Builder $query, string $state): Builder
    {
        return match ($state) {
            'pending' => $query->where('approval_status', 'pending')->whereNull('info_requested_at'),
            'info'    => $query->where('approval_status', 'pending')->whereNotNull('info_requested_at'),
            default   => $query->where('approval_status', $state),
        };
    }

    /** @return array{url:string, mime:string, image:bool, name:string}|null */
    private function license(BusinessProfile $profile): ?array
    {
        $path = $profile->license_document_url;
        if (! $path || ! Storage::disk('local')->exists($path)) {
            return null;
        }
        $file = $profile->application['license'] ?? [];
        $mime = $file['mime'] ?? 'application/octet-stream';

        return ['url' => route('admin.business.license', $profile->id), 'mime' => $mime, 'image' => str_starts_with($mime, 'image/'), 'name' => $file['name'] ?? 'الرخصة'];
    }

    private function orders(User $user): array
    {
        $n = Order::where('user_id', $user->id)->selectRaw("COUNT(*) AS n, COUNT(*) FILTER (WHERE order_status = 'cancelled') AS cancelled,
            COALESCE(SUM(total_price - COALESCE(delivery_fee, 0)) FILTER (WHERE order_status <> 'cancelled'), 0) AS total, MAX(created_at) AS last")->toBase()->first();

        return ['count' => (int) $n->n, 'cancelled' => (int) $n->cancelled, 'total' => (float) $n->total,
            'last' => $n->last ? Arabic::date(\Illuminate\Support\Carbon::parse($n->last)) : null];
    }

    /** نفس الأثر لنسبة يجرّبها الأدمن قبل الحفظ ($percent = null: النسبة العادية) */
    public function tryPercent(int $id, ?int $percent): ?array
    {
        $profile = BusinessProfile::sent()->with('user')->find($id);

        return $profile?->user ? $this->effect($profile, $profile->user, $this->special($profile, $percent)) : null;
    }

    /** ماذا تغيّر الموافقة: نسبة الخصم، ومثال بسعر حقيقي، وهل في أحجام تنباع تحت كلفتها */
    private function effect(BusinessProfile $profile, User $user, ?int $special): array
    {
        $variant = ProductVariant::with('product')->where('sku', self::SAMPLE_SKU)->first();
        $trade = (clone $profile)->fill(['approval_status' => 'approved', 'discount_percent' => $special]);
        $as = (clone $user)->forceFill($this->trade($profile))->setRelation('businessProfile', $trade);

        return [
            'percent'  => $trade->discountPercent(),
            'standard' => $profile->standardPercent(),
            'special'  => $special,
            'below'    => ProductVariant::where('is_active', true)->where('base_price', '>', 0)->get()->filter(fn (ProductVariant $v) => $v->tradePriceFor($as) < $v->cost())->count(),
            'sample'   => $variant ? ['name' => $variant->product->name_ar . ' ' . $variant->weight_label, 'from' => (float) $variant->base_price, 'to' => $variant->tradePriceFor($as)] : null,
        ];
    }

    /**
     * ما يلزم الانتباه له قبل القرار.
     *
     * @return list<array{level:string, text:string, link?:int}> level = bad | warn | ok
     */
    private function checks(BusinessProfile $profile, User $user, ?array $license): array
    {
        $label = $profile->referenceLabel();
        $checks = [];

        if (! $profile->reference_number) {
            $checks[] = ['level' => 'bad', 'text' => "ما كتب {$label}."];
        } else {
            $same = BusinessProfile::with('user')->where('id', '<>', $profile->id)
                ->whereRaw("regexp_replace(lower(reference_number), '[^[:alnum:]]', '', 'g') = regexp_replace(lower(?), '[^[:alnum:]]', '', 'g')", [$profile->reference_number])->first();
            $checks[] = $same
                ? ['level' => 'bad', 'text' => "{$label} نفسه مستخدم بحساب «{$same->business_name}».", 'link' => $same->id]
                : ['level' => 'ok', 'text' => "{$label} مكتوب ومو مكرر عند غيره."];
        }
        $checks[] = $license ? ['level' => 'ok', 'text' => 'الرخصة مرفوعة، افتحها وقارن الاسم والرقم.']
            : ['level' => $profile->isPharmacist() ? 'bad' : 'warn', 'text' => 'ما رفع صورة الرخصة.'];

        $twin = BusinessProfile::where('id', '<>', $profile->id)->whereHas('user', fn ($q) => $q->where('phone', $user->phone))->first();
        if ($twin) {
            $checks[] = ['level' => 'warn', 'text' => "نفس الهاتف مستخدم بحساب «{$twin->business_name}».", 'link' => $twin->id];
        }
        $name = BusinessProfile::where('id', '<>', $profile->id)->whereRaw('lower(trim(business_name)) = lower(trim(?))', [$profile->business_name])->first();
        if ($name && $name->id !== $twin?->id) {
            $checks[] = ['level' => 'warn', 'text' => 'في حساب تاني بنفس اسم النشاط.', 'link' => $name->id];
        }
        if (! $user->is_active) {
            $checks[] = ['level' => 'bad', 'text' => 'حسابه موقوف.'];
        }

        return $checks;
    }

    private function history(BusinessProfile $profile): array
    {
        $said = ['approved' => 'اعتماد', 'rejected' => 'رفض', 'withdrawn' => 'سحب الاعتماد', 'info' => 'طلب معلومة', 'reply' => 'رد صاحب الحساب', 'discount' => 'تغيير الخصم'];
        $lines = collect($profile->reviews ?? [])->map(fn (array $r) => ['text' => $said[$r['decision']] ?? $r['decision'], 'note' => $r['note'], 'at' => Arabic::time(\Illuminate\Support\Carbon::parse($r['at']))]);

        return $lines->prepend(['text' => 'فتح الحساب', 'note' => null, 'at' => Arabic::time($profile->created_at)])->all();
    }

    // ===== القرار =====

    /**
     * @param string $decision approve | reject | ask | withdraw
     * @param int|null $percent مع الموافقة فقط: خصم خاص لهذا الحساب، null = النسبة العادية
     * @return string رسالة النجاح
     */
    public function decide(int $id, string $decision, string $seen, ?string $note, User $admin, ?int $percent = null): string
    {
        $message = DB::transaction(function () use ($id, $decision, $seen, $note, $admin, $percent) {
            $profile = $this->locked($id, $seen);
            if (! in_array($this->state($profile), self::ALLOWED[$decision], true)) {
                $this->refuse("حالة الحساب «{$this->row($profile)['stateText']}»، وهالقرار ما بيمشي منها.");
            }
            $name = "«{$profile->business_name}»";

            match ($decision) {
                'approve'  => $this->approve($profile, $note, $admin, $percent),
                'ask'      => $profile->backToReview()->fill(['review_note' => $note, 'info_requested_at' => now()])->logReview('info', $note, $admin),
                default    => $profile->fill(['approval_status' => 'rejected', 'approved_at' => now(), 'approved_by' => $admin->id, 'info_requested_at' => null, 'review_note' => $note, 'discount_percent' => null])
                    ->logReview($decision === 'withdraw' ? 'withdrawn' : 'rejected', $note, $admin),
            };
            $profile->save();
            DB::afterCommit(fn () => defer(fn () => $this->push->businessReviewed($profile->user->fresh())));

            return match ($decision) {
                'approve'  => "انعتمد حساب {$name}، " . ($profile->hasTradePrices() ? "وخصمه {$profile->discountPercent()}% اشتغل." : 'وبيشتري بالسعر العادي.'),
                'ask'      => "وصل طلبك لصاحب حساب {$name}. لما يرد بيرجع لقائمة القرار.",
                'reject'   => "ما انعتمد حساب {$name}، والسبب ظاهر عنده.",
                'withdraw' => "انسحب اعتماد حساب {$name}، ورجعت أسعاره عادية.",
            };
        });

        return $message;
    }

    /** تغيير خصم حساب معتمد. يسري على طلباته الجديدة فقط: سعر كل طلب محفوظ فيه. $percent = null: النسبة العادية */
    public function setDiscount(int $id, ?int $percent, string $seen, User $admin): string
    {
        return DB::transaction(function () use ($id, $percent, $seen, $admin) {
            $profile = $this->locked($id, $seen);
            if (! $profile->isApproved()) {
                $this->refuse('الخصم بيتغيّر للحساب المعتمد بس.');
            }
            $before = $profile->discountPercent();
            $profile->discount_percent = $this->special($profile, $percent);
            $now = $profile->discountPercent();
            if ($now === $before) {
                $this->refuse("خصم هالحساب {$now}% أصلاً، ما تغيّر شي.");
            }
            $profile->logReview('discount', "من {$before}% لـ {$now}%", $admin)->save();
            DB::afterCommit(fn () => defer(fn () => $this->push->businessReviewed($profile->user->fresh())));

            return "صار خصم «{$profile->business_name}» {$now}%. طلباته القديمة بقيت بأسعارها.";
        });
    }

    /** الملف مقفولاً للتعديل، بشرط أن يكون كما رآه الأدمن */
    private function locked(int $id, string $seen): BusinessProfile
    {
        $profile = BusinessProfile::whereKey($id)->lockForUpdate()->with('user')->first() ?? $this->refuse('هالحساب مو موجود.');
        if ($this->fingerprint($profile) !== $seen) {
            $this->refuse('الملف تغيّر قبل لحظة. راجعه من جديد وبعدها خود القرار.');
        }

        return $profile;
    }

    /** نسبة تساوي النسبة العادية مو نسبة خاصة */
    private function special(BusinessProfile $profile, ?int $percent): ?int
    {
        return $percent === $profile->standardPercent() ? null : $percent;
    }

    private function approve(BusinessProfile $profile, ?string $note, User $admin, ?int $percent): void
    {
        $profile->discount_percent = $this->special($profile, $percent);
        $note ??= $profile->discount_percent === null ? null : "بخصم خاص {$profile->discount_percent}%";
        $profile->fill(['approval_status' => 'approved', 'approved_at' => now(), 'approved_by' => $admin->id, 'info_requested_at' => null, 'review_note' => null])
            ->logReview('approved', $note, $admin);
        $profile->user->forceFill($this->trade($profile))->save();
    }

    /** بيانات المستخدم بعد الاعتماد: الشريحة تحدد أسعار tier_prices، والدور يفتح الواجهة التجارية */
    private function trade(BusinessProfile $profile): array
    {
        $tier = CustomerTier::where('slug', $profile->isPharmacist() ? 'pharmacist' : 'merchant')->value('id');

        return ['role' => 'business_customer'] + ($tier ? ['tier_id' => $tier] : []);
    }

    private function fingerprint(BusinessProfile $profile): string
    {
        return md5(json_encode([$this->state($profile), $profile->business_type, $profile->business_name, $profile->reference_number, $profile->license_document_url, count($profile->reviews ?? []), $profile->application['submittedAt'] ?? null]));
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['business' => $message]);
    }
}
