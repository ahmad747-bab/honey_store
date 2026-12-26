<?php

namespace App\Services\Admin;

use App\Models\BusinessProfile;
use App\Models\Offer;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\Arabic;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * العروض: أربعة أنواع، حاسبة ربح قبل النشر، ونتيجة كل عرض بعده.
 * الحاسبة والنشر يمران من plan() نفسها، والسعر من Offer::priceFrom نفسها التي يستعملها الموقع.
 */
class AdminOffers
{
    public const KINDS = [
        'royal'     => ['الملكي', 'مخبّى بالخلية وبالتطبيق. قوي وقصير: 5 ساعات بالكتير'],
        'season'    => ['الموسم', 'مناسبة إلها اسم، على كذا منتج سوا'],
        'timed'     => ['المؤقت', 'منتج واحد لمدة محددة. بآخر يومين بيصير «آخر فرصة»'],
        'permanent' => ['الدائم', 'بلا نهاية، لحتى توقفه إنت'],
    ];
    public const STATES = ['running' => 'شغّالة', 'coming' => 'جاية', 'done' => 'خالصة'];

    // ===== القراءة =====

    public function page(string $state, int $perPage = 20): LengthAwarePaginator
    {
        $page = $this->in($state)->with('product', 'variant')->orderByDesc('is_secret')
            ->orderByRaw($state === 'done' ? 'LEAST(COALESCE(ends_at, updated_at), updated_at) DESC' : 'COALESCE(ends_at, ?) ASC', $state === 'done' ? [] : ['2999-01-01'])
            ->orderByDesc('id')->paginate($perPage)->withQueryString();
        $results = $this->results($page->pluck('id')->all());

        return $page->through(fn (Offer $o) => $this->row($o) + ['result' => $results[$o->id]]);
    }

    /** @return array{running:int, coming:int, done:int} */
    public function counts(): array
    {
        return collect(self::STATES)->map(fn ($l, $state) => $this->in($state)->count())->all();
    }

    public function find(int $id): ?array
    {
        $offer = Offer::with('product.variants', 'variant')->find($id);
        if (! $offer) {
            return null;
        }
        $row = $this->row($offer);
        $open = $row['state'] !== 'done';

        return $row + [
            'result'     => $this->results([$id])[$id],
            'sizes'      => $this->sizes($offer)->map(fn (ProductVariant $v) => $this->math($offer, $v))->all(),
            'from'       => Arabic::time($offer->starts_at),
            'to'         => Arabic::time($offer->ends_at),
            'productId'  => $offer->product_id,
            'mates'      => $open && $row['kind'] === 'season' ? $this->open()->where('title_ar', $offer->title_ar)->where('is_secret', false)->whereKeyNot($id)->count() : 0,
            'canRestart' => ! $offer->is_active && ($offer->ends_at === null || $offer->ends_at->isFuture()),
            'canMove'    => $open && $row['kind'] !== 'royal',
        ];
    }

    /** ما يحتاجه نموذج عرض جديد. like = "اعمل متله" */
    public function form(?int $like, ?int $product): array
    {
        $old = $like ? Offer::find($like) : null;
        $season = $this->open()->where('is_secret', false)->whereNotNull('title_ar')->orderBy('starts_at')->first();
        $inSeason = $season ? $this->open()->where('title_ar', $season->title_ar)->pluck('product_id')->all() : [];

        return [
            'products' => Product::with('variants')->where('is_active', true)->orderBy('category_id')->orderBy('sort_order')->get()
                ->map(fn (Product $p) => [
                    'id' => $p->id, 'name' => $p->name_ar, 'image' => $p->image_url ? asset($p->image_url) : null, 'taken' => in_array($p->id, $inSeason, true),
                    'sizes' => $p->variants->filter(fn ($v) => $this->sellable($v))->map(fn (ProductVariant $v) => ['id' => $v->id, 'label' => $v->weight_label, 'price' => (float) $v->base_price])->values()->all(),
                ])->filter(fn ($p) => $p['sizes'])->values()->all(),
            'season' => $season ? ['ar' => $season->title_ar, 'en' => $season->title_en, 'until' => $season->ends_at?->timezone($this->tz())->format('Y-m-d')] : null,
            'start'  => [
                'kind'    => $old?->kind() ?? 'timed',
                'product' => $old?->product_id ?? $product,
                'size'    => $old?->product_variant_id,
                'type'    => $old->discount_type ?? Offer::PERCENT,
                'value'   => $old->discount_value ?? '',
                'title'   => $old?->kind() === 'season' ? $old->title_ar : null,
            ],
        ];
    }

    /** الحاسبة: كل حجم بسعره وربحه قبل العرض وبعده، وأعلى حسم بلا خسارة */
    public function preview(array $input): array
    {
        [$offers, $products] = $this->plan($input);
        $rows = $offers->flatMap(fn (Offer $o) => $this->sizes($o)->map(fn (ProductVariant $v) => $this->math($o, $v)));
        $after = $rows->sum('after');

        return [
            'rows'  => $rows->all(),
            'loss'  => $rows->where('after', '<', 0)->count(),
            'guess' => $rows->contains('estimated', true),
            'max'   => $offers->first()->discount_type === Offer::PERCENT ? $this->maxPercent($offers) : null,
            // كم مرة أكثر لازم يبيع ليربح نفس ربحه الآن
            'times' => $after > 0 ? round($rows->sum('before') / $after, 1) : null,
            'ends'  => Arabic::time($offers->first()->ends_at),
            'from'  => $offers->first()->starts_at->isFuture() ? Arabic::time($offers->first()->starts_at) : null,
            'notes' => $this->notes($offers, $products),
        ];
    }

    // ===== التنفيذ =====

    /** @return array{0:int, 1:string} رقم العرض ورسالة النجاح */
    public function publish(array $input, bool $acceptLoss): array
    {
        return DB::transaction(function () use ($input, $acceptLoss) {
            DB::statement("SELECT pg_advisory_xact_lock(hashtext('offers'))");   // نشرتان بنفس اللحظة: الثانية ترى الأولى
            [$offers, $products] = $this->plan($input);
            $losing = $offers->sum(fn (Offer $o) => $this->sizes($o)->filter(fn ($v) => $this->math($o, $v)['after'] < 0)->count());
            if ($losing && ! $acceptLoss) {
                $this->refuse('هالحسم بيبيع بخسارة. خفّفه، أو علّم إنك موافق على الخسارة.');
            }
            $offers->each(fn (Offer $o) => $o->unsetRelations()->save());
            $first = $offers->first();
            $name = $offers->count() > 1 ? Arabic::count($offers->count(), 'منتج', 'منتجين', 'منتجات') : $products[$first->product_id]->name_ar;

            return [$first->id, $first->starts_at->isFuture() ? "انحفظ العرض على {$name}، وبيبدأ " . Arabic::time($first->starts_at) . '.' : "العرض على {$name} صار شغّال بالموقع والتطبيق."];
        });
    }

    /** @param bool $season إيقاف كل منتجات الموسم معاً */
    public function stop(int $id, bool $season = false): string
    {
        $offer = $this->get($id);
        $all = $season && $offer->kind() === 'season' ? $this->open()->where('is_secret', false)->where('title_ar', $offer->title_ar) : Offer::whereKey($id);
        $count = $all->where('is_active', true)->update(['is_active' => false, 'updated_at' => now()]);

        return $season ? "وقف موسم «{$offer->title_ar}» على " . Arabic::count($count, 'منتج', 'منتجين', 'منتجات') . '.' : 'وقف العرض، ورجع السعر الأساسي.';
    }

    public function restart(int $id): string
    {
        return DB::transaction(function () use ($id) {
            DB::statement("SELECT pg_advisory_xact_lock(hashtext('offers'))");
            $offer = $this->get($id);
            if ($offer->is_active || $offer->ends_at?->isPast()) {
                $this->refuse('هالعرض ما بيرجع. اعمل واحد جديد متله.');
            }
            $this->checkClash(collect([$offer]), $id);
            $offer->update(['is_active' => true]);

            return 'رجع العرض شغّال.';
        });
    }

    public function moveEnd(int $id, string $until): string
    {
        $offer = $this->get($id);
        $ends = $this->day($until)->endOfDay()->utc();
        if ($offer->is_secret || ! $offer->is_active || $offer->ends_at?->isPast()) {
            $this->refuse('ما فيك تغيّر وقت هالعرض.');
        }
        if ($ends->isPast() || $ends->lte($offer->starts_at)) {
            $this->refuse('النهاية لازم تكون بعد اليوم وبعد بداية العرض.');
        }
        $offer->update(['ends_at' => $ends]);

        return 'صار العرض لحد ' . Arabic::date($ends) . '.';
    }

    // ===== الداخل =====

    /** يحوّل النموذج إلى عروض جاهزة (غير محفوظة)، أو يرفض برسالة واضحة. @return array{0:Collection<int,Offer>, 1:Collection<int,Product>} */
    private function plan(array $in): array
    {
        $kind = $in['kind'];
        $ids = $kind === 'season' ? array_map('intval', $in['products'] ?? []) : array_filter([(int) ($in['product'] ?? 0)]);
        $products = Product::with('variants')->where('is_active', true)->whereKey($ids)->orderBy('sort_order')->get()->keyBy('id');
        if (! $ids || $products->count() !== count(array_unique($ids))) {
            $this->refuse($kind === 'season' ? 'اختار منتج واحد على الأقل للموسم.' : 'اختار المنتج.');
        }
        $size = $kind === 'season' ? null : ((int) ($in['size'] ?? 0) ?: null);
        $variant = $size ? $products->first()->variants->firstWhere('id', $size) ?? $this->refuse('هالحجم مو من هالمنتج.') : null;

        $value = (float) ($in['value'] ?? 0);
        if (($in['type'] ?? '') === Offer::PRICE && $kind !== 'season') {
            $variant ?? $this->refuse('السعر الجديد بيكون لحجم واحد. اختار الحجم.');
            if ($value <= 0 || $value >= (float) $variant->base_price) {
                $this->refuse('السعر الجديد لازم يكون أقل من ' . number_format((float) $variant->base_price) . '.');
            }
            $type = Offer::PRICE;
        } else {
            $type = Offer::PERCENT;
            if ($value < 1 || $value > 90) {
                $this->refuse('اكتب نسبة الحسم، من 1 لـ 90.');
            }
        }
        $title = $kind === 'season' ? (trim((string) ($in['title'] ?? '')) ?: $this->refuse('اكتب اسم الموسم.')) : null;
        [$starts, $ends] = $this->window($kind, $in);

        $offers = $products->values()->map(fn (Product $p) => (new Offer([
            'product_id' => $p->id, 'product_variant_id' => $variant?->id, 'discount_type' => $type, 'discount_value' => $value,
            'title_ar' => $title ?? ($kind === 'royal' ? 'العرض الملكي' : null), 'title_en' => $title ? (trim((string) ($in['title_en'] ?? '')) ?: null) : ($kind === 'royal' ? 'Royal offer' : null),
            'starts_at' => $starts, 'ends_at' => $ends, 'is_active' => true, 'is_secret' => $kind === 'royal',
        ]))->setRelation('product', $p)->setRelation('variant', $variant));

        if ($offers->every(fn (Offer $o) => $this->sizes($o)->isEmpty())) {
            $this->refuse('هالمنتج ما إله سعر معروض لسا.');
        }
        $this->checkClash($offers);

        return [$offers, $products];
    }

    /** @return array{0:Carbon, 1:?Carbon} */
    private function window(string $kind, array $in): array
    {
        if ($kind === 'royal') {
            return [now(), now()->addHours(min(Offer::SECRET_MAX_HOURS, max(1, (int) ($in['hours'] ?? 4))))];
        }
        $starts = empty($in['from']) || $this->day($in['from'])->lte(now()) ? now() : $this->day($in['from'])->utc();
        if ($kind === 'permanent') {
            return [$starts, null];
        }
        $ends = ($in['length'] ?? '') === 'date'
            ? $this->day($in['until'] ?? null ?: $this->refuse('اختار تاريخ النهاية.'))->endOfDay()->utc()
            : $starts->copy()->timezone($this->tz())->addDays(max(1, (int) ($in['length'] ?? 7)))->endOfDay()->utc();
        if ($ends->lte($starts) || $ends->isPast()) {
            $this->refuse('تاريخ النهاية لازم يكون بعد البداية.');
        }

        return [$starts, $ends];
    }

    /** موسم واحد وعرض ملكي واحد بنفس الوقت: الموقع عنده مكان لواحد من كل نوع */
    private function checkClash(Collection $offers, ?int $except = null): void
    {
        $new = $offers->first();
        $others = $this->open()->with('product')->when($except, fn ($q) => $q->whereKeyNot($except))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $new->starts_at))->when($new->ends_at, fn ($q) => $q->where('starts_at', '<', $new->ends_at));

        if ($new->is_secret) {
            if ($other = (clone $others)->where('is_secret', true)->first()) {
                $this->refuse("في عرض ملكي شغّال على {$other->product->name_ar} لحد " . Arabic::time($other->ends_at) . '. أوقفه أو انتظره يخلص.');
            }
            $public = (clone $others)->where('is_secret', false)->where('product_id', $new->product_id)->get();
            $wins = $this->sizes($new)->contains(fn (ProductVariant $v) => $v->stock_quantity > 0
                && $public->every(fn (Offer $o) => ! $o->appliesTo($v) || $new->priceFrom((float) $v->base_price) < $o->priceFrom((float) $v->base_price)));
            $wins || $this->refuse('العرض الملكي ما رح يبين: المنتج خالص، أو عليه عرض أقوى. زيد الحسم أو اختار غيره.');
        } elseif ($new->title_ar !== null) {
            if ($other = (clone $others)->where('is_secret', false)->whereNotNull('title_ar')->where('title_ar', '<>', $new->title_ar)->first()) {
                $this->refuse("في موسم شغّال بنفس الوقت: «{$other->title_ar}». ضيف المنتجات عليه، أو أوقفه أول.");
            }
            if ($other = (clone $others)->where('title_ar', $new->title_ar)->whereIn('product_id', $offers->pluck('product_id'))->first()) {
                $this->refuse("{$other->product->name_ar} موجود بهالموسم أصلاً.");
            }
        }
    }

    /** @return list<string> ملاحظات تهم الأدمن قبل النشر ولا تمنعه */
    private function notes(Collection $offers, Collection $products): array
    {
        $notes = [];
        $gone = $offers->filter(fn (Offer $o) => $this->sizes($o)->every(fn ($v) => $v->stock_quantity <= 0))->map(fn (Offer $o) => $o->product->name_ar);
        if ($gone->isNotEmpty()) {
            $notes[] = $gone->implode('، ') . ': خالص من المخزون، فالعرض ما بيبين لحتى يتعبّى.';
        }
        foreach ($this->open()->where('is_secret', false)->whereIn('product_id', $products->keys())->get() as $o) {
            $notes[] = "{$products[$o->product_id]->name_ar} عليه عرض تاني ({$this->discount($o)}). الزبون بياخد الأوفر، ما بينجمعوا.";
        }
        $trade = max(100 * max(config('store.business_discounts')), (int) BusinessProfile::where('approval_status', 'approved')->max('discount_percent'));
        if ($offers->first()->discount_type === Offer::PERCENT && $offers->first()->discount_value <= $trade) {
            $notes[] = "التجار عندهم حسم لحد {$trade}% أصلاً، فهالعرض للزباين العاديين.";
        }

        return array_values(array_unique($notes));
    }

    /** أعلى نسبة ما بتخلي ولا حجم تحت كلفته */
    private function maxPercent(Collection $offers): int
    {
        $sizes = $offers->flatMap(fn (Offer $o) => $this->sizes($o));
        for ($p = 90; $p > 0; $p--) {
            $try = new Offer(['discount_type' => Offer::PERCENT, 'discount_value' => $p]);
            if ($sizes->every(fn (ProductVariant $v) => $try->priceFrom((float) $v->base_price) >= $v->cost())) {
                return $p;
            }
        }

        return 0;
    }

    private function math(Offer $offer, ProductVariant $v): array
    {
        $base = (float) $v->base_price;
        $price = $offer->priceFrom($base);

        return ['name' => $offer->product->name_ar, 'size' => $v->weight_label, 'base' => $base, 'price' => $price, 'cost' => $v->cost(), 'estimated' => $v->costIsEstimated(),
            'before' => round($base - $v->cost(), 2), 'after' => round($price - $v->cost(), 2), 'stock' => (int) $v->stock_quantity];
    }

    /** أحجام العرض المعروضة للبيع */
    private function sizes(Offer $offer): Collection
    {
        return $offer->product->variants->filter(fn (ProductVariant $v) => $this->sellable($v) && ($offer->product_variant_id === null || $offer->product_variant_id === $v->id))->values();
    }

    private function sellable(ProductVariant $v): bool
    {
        return $v->is_active && (float) $v->base_price > 0;
    }

    /** @return array<int, array{count:int, sales:float, profit:float}> */
    private function results(array $ids): array
    {
        $rows = OrderItem::join('orders', 'orders.id', '=', 'order_items.order_id')->where('orders.order_status', '<>', 'cancelled')->whereIn('offer_id', $ids)->groupBy('offer_id')
            ->selectRaw('offer_id, SUM(quantity) AS n, SUM(subtotal) AS sales, SUM(quantity * COALESCE(unit_cost, 0)) AS cost')->toBase()->get()->keyBy('offer_id');

        return collect($ids)->mapWithKeys(fn ($id) => [$id => ['count' => (int) ($rows[$id]->n ?? 0), 'sales' => (float) ($rows[$id]->sales ?? 0), 'profit' => (float) ($rows[$id]->sales ?? 0) - (float) ($rows[$id]->cost ?? 0)]])->all();
    }

    private function row(Offer $o): array
    {
        $state = match (true) {
            ! $o->is_active || $o->ends_at?->isPast() => 'done',
            $o->starts_at->isFuture()                 => 'coming',
            default                                   => 'running',
        };
        $left = fn (CarbonInterface $at) => $at->copy()->locale('ar')->diffForHumans(now(), ['syntax' => CarbonInterface::DIFF_ABSOLUTE]);

        return [
            'id'       => $o->id,
            'name'     => $o->product->name_ar,
            'image'    => $o->product->image_url ? asset($o->product->image_url) : null,
            'size'     => $o->variant?->weight_label ?? 'كل الأحجام',
            'kind'     => $o->kind(),
            'label'    => self::KINDS[$o->kind()][0],
            'title'    => $o->kind() === 'season' ? $o->title_ar : null,
            'discount' => $this->discount($o),
            'state'    => $state,
            'time'     => match ($state) {
                'coming'  => 'بيبدأ بعد ' . $left($o->starts_at),
                'running' => $o->ends_at ? 'باقي ' . $left($o->ends_at) : 'بلا نهاية',
                default   => $o->ends_at?->isPast() ? 'خلص ' . Arabic::time($o->ends_at) : 'وقّفته ' . Arabic::time($o->updated_at),
            },
            'last'     => $state === 'running' && $o->kind() === 'timed' && $o->ends_at->lte(now()->addHours(48)),
        ];
    }

    private function discount(Offer $o): string
    {
        return $o->discount_type === Offer::PRICE ? number_format($o->discount_value) . ' ليرة' : '−' . ($o->discount_value + 0) . '%';
    }

    private function in(string $state): Builder
    {
        return match ($state) {
            'running' => $this->open()->where('starts_at', '<=', now()),
            'coming'  => $this->open()->where('starts_at', '>', now()),
            default   => Offer::query()->where(fn ($q) => $q->where('is_active', false)->orWhere('ends_at', '<=', now())),
        };
    }

    /** المفعّلة التي لم تنتهِ: شغّالة أو قادمة */
    private function open(): Builder
    {
        return Offer::query()->where('is_active', true)->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    private function get(int $id): Offer
    {
        return Offer::with('product.variants', 'variant')->find($id) ?? $this->refuse('هالعرض مو موجود.');
    }

    private function day(string $date): Carbon
    {
        return Carbon::createFromFormat('Y-m-d', $date, $this->tz())->startOfDay();
    }

    private function tz(): string
    {
        return config('store.timezone');
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['offer' => $message]);
    }
}
