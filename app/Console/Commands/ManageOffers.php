<?php

namespace App\Console\Commands;

use App\Models\Offer;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

/**
 * إدارة العروض من سطر الأوامر إلى أن تُبنى لوحة الإدارة.
 *
 *   php artisan store:offer                                   ← العروض الحالية والقادمة والمنتهية مؤخراً
 *   php artisan store:offer products                          ← المنتجات وأحجامها (لمعرفة ما تكتبه)
 *   php artisan store:offer add thorn-honey --percent=20 --until=2027-01-31 --title="عروض الشتاء"
 *   php artisan store:offer add thorn-honey --percent=15 --size=500          ← حجم 500 غرام فقط
 *   php artisan store:offer add thorn-honey --price=750 --size=HONEY-01-500  ← سعر جديد لحجم واحد
 *   php artisan store:offer add sidr-honey --percent=30 --secret --hours=4    ← عرض سرّي مخبّى بالخلية (5 ساعات كحد أقصى)
 *   php artisan store:offer end 3                             ← إيقاف العرض رقم 3 الآن
 *
 * المنتج: الـ slug أو رقمه أو اسمه العربي. التواريخ بتوقيت دمشق (حتى = نهاية ذلك اليوم).
 */
class ManageOffers extends Command
{
    protected $signature = 'store:offer
                            {action=list : list | products | add | end}
                            {target? : المنتج (slug أو رقم أو اسم) مع add، أو رقم العرض مع end}
                            {--percent= : نسبة الحسم (1 إلى 90)}
                            {--price= : سعر جديد ثابت (لحجم واحد فقط، مع --size)}
                            {--size= : حجم واحد فقط: الغرامات (500) أو الـ SKU}
                            {--from= : البداية YYYY-MM-DD أو "YYYY-MM-DD HH:MM" (الافتراضي: الآن)}
                            {--until= : تاريخ النهاية YYYY-MM-DD (الافتراضي: مفتوح حتى الإيقاف)}
                            {--hours= : مدة العرض بالساعات بدل --until}
                            {--secret : عرض سرّي مخبّى بالخلية (صفحة العروض)، مدته 5 ساعات أو أقل بـ --hours}
                            {--title= : عنوان العرض بالعربي، مثل "عروض الشتاء"}
                            {--title-en= : عنوان العرض بالإنكليزي}';

    protected $description = 'إضافة العروض على المنتجات وعرضها وإيقافها';

    public function handle(): int
    {
        return match ($this->argument('action')) {
            'list'     => $this->listOffers(),
            'products' => $this->listProducts(),
            'add'      => $this->addOffer(),
            'end'      => $this->endOffer(),
            default    => $this->invalid('الإجراء يجب أن يكون: list أو products أو add أو end'),
        };
    }

    private function listOffers(): int
    {
        $offers = Offer::with(['product', 'variant'])
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()->subDays(30)))
            ->orderByDesc('id')
            ->get();

        if ($offers->isEmpty()) {
            $this->line('لا توجد عروض بعد. للإضافة: php artisan store:offer add <المنتج> --percent=20 --until=YYYY-MM-DD');

            return self::SUCCESS;
        }

        $this->table(['#', 'المنتج', 'الحجم', 'الحسم', 'من', 'حتى', 'الحالة', 'العنوان'], $offers->map(fn (Offer $o) => [
            $o->id,
            $o->product?->name_ar,
            $o->variant?->weight_label ?? 'كل الأحجام',
            $o->discount_type === Offer::PRICE ? number_format($o->discount_value) . ' ل.ج' : rtrim(rtrim(number_format($o->discount_value, 2), '0'), '.') . '%',
            $this->local($o->starts_at),
            $o->ends_at ? $this->local($o->ends_at) : 'مفتوح',
            $this->status($o) . ($o->is_secret ? ' 🤫 سرّي' : ''),
            (string) $o->title_ar,
        ])->all());

        return self::SUCCESS;
    }

    private function listProducts(): int
    {
        $rows = Product::with('variants')->orderBy('category_id')->orderBy('sort_order')->get()
            ->map(fn (Product $p) => [
                $p->slug,
                $p->name_ar,
                $p->variants->map(fn (ProductVariant $v) => ($v->weight_grams ? $v->weight_grams . 'g' : $v->weight_label) . ' (' . $v->sku . ')')->implode('، '),
            ]);

        $this->table(['المنتج (اكتبه هكذا)', 'الاسم', 'الأحجام'], $rows->all());

        return self::SUCCESS;
    }

    private function addOffer(): int
    {
        $product = $this->findProduct((string) $this->argument('target'));
        if (! $product) {
            return self::FAILURE;
        }

        $variant = null;
        if ($size = $this->option('size')) {
            $variant = $product->variants->first(fn (ProductVariant $v) => strcasecmp($v->sku, $size) === 0 || (string) $v->weight_grams === preg_replace('/\D/', '', $size));
            if (! $variant) {
                return $this->invalid("الحجم «{$size}» غير موجود في {$product->name_ar}. الأحجام: "
                    . $product->variants->map(fn ($v) => $v->weight_grams . 'g / ' . $v->sku)->implode('، '));
            }
        }

        $percent = $this->option('percent');
        $price = $this->option('price');
        if (($percent === null) === ($price === null)) {
            return $this->invalid('حدّد نوع الحسم: --percent=20 أو --price=750 (واحد منهما فقط).');
        }

        if ($percent !== null) {
            $percent = (float) $percent;
            if ($percent < 1 || $percent > 90) {
                return $this->invalid('النسبة يجب أن تكون بين 1 و 90.');
            }
        } else {
            $price = (float) $price;
            if (! $variant) {
                return $this->invalid('السعر الثابت يكون لحجم واحد: أضف --size=500 مثلاً.');
            }
            if ($price <= 0 || $price >= (float) $variant->base_price) {
                return $this->invalid('السعر الجديد يجب أن يكون أقل من السعر الأساسي (' . number_format((float) $variant->base_price) . ').');
            }
        }

        $secret = (bool) $this->option('secret');
        $hours = $this->option('hours') ?? ($secret ? Offer::SECRET_MAX_HOURS : null);
        if ($hours !== null && (! is_numeric($hours) || $hours <= 0)) {
            return $this->invalid('المدة بالساعات، مثل --hours=4.');
        }
        if ($secret && $hours > Offer::SECRET_MAX_HOURS) {
            return $this->invalid('العرض السرّي مدته ' . Offer::SECRET_MAX_HOURS . ' ساعات كحد أقصى.');
        }
        if ($hours !== null && $this->option('until')) {
            return $this->invalid($secret ? 'العرض السرّي مدته بالساعات: استخدم --hours بدل --until.' : 'استخدم --hours أو --until، واحد منهما فقط.');
        }

        $tz = config('store.timezone', 'Asia/Damascus');
        try {
            $from = $this->option('from');
            $startsAt = $from ? Carbon::parse($from, $tz)->utc() : now();
            $endsAt = match (true) {
                $hours !== null                 => $startsAt->copy()->addMinutes((int) round($hours * 60)),
                (bool) $this->option('until')   => Carbon::parse($this->option('until'), $tz)->endOfDay()->utc(),
                default                         => null,
            };
        } catch (\Throwable) {
            return $this->invalid('صيغة التاريخ: YYYY-MM-DD، مثل 2027-01-31 (ومع البداية يمكن إضافة الساعة: "2027-01-31 18:00").');
        }
        if ($endsAt && $endsAt->lte($startsAt)) {
            return $this->invalid('تاريخ النهاية يجب أن يكون بعد البداية.');
        }
        if ($endsAt && $endsAt->lte(now())) {
            return $this->invalid('تاريخ النهاية مضى بالفعل.');
        }

        $offer = Offer::create([
            'product_id'         => $product->id,
            'product_variant_id' => $variant?->id,
            'discount_type'      => $percent !== null ? Offer::PERCENT : Offer::PRICE,
            'discount_value'     => $percent ?? $price,
            'title_ar'           => $this->option('title') ?: null,
            'title_en'           => $this->option('title-en') ?: null,
            'starts_at'          => $startsAt,
            'ends_at'            => $endsAt,
            'is_active'          => true,
            'is_secret'          => $secret,
        ]);

        $this->info("✔ أُضيف العرض #{$offer->id}: {$product->name_ar} — " . ($variant ? $variant->weight_label : 'كل الأحجام')
            . ' — ' . ($percent !== null ? "{$percent}%" : number_format($price) . ' ل.ج')
            . ' — ' . ($endsAt ? 'حتى ' . $this->local($endsAt) : 'مفتوح حتى الإيقاف')
            . ($startsAt->gt(now()) ? ' (يبدأ ' . $this->local($startsAt) . ')' : ''));

        if (! $product->variants->contains(fn (ProductVariant $v) => $offer->appliesTo($v) && $v->is_active && $v->stock_quantity > 0)) {
            $this->warn('⚠ المخزون صفر لهذا المنتج، فلن يظهر العرض في الموقع حتى يتوفر.');
        }

        // معاينة الأسعار بعد العرض لكل حجم (للزبون العادي)
        $this->table(['الحجم', 'السعر الأساسي', 'سعر العرض'], $product->variants
            ->filter(fn (ProductVariant $v) => $offer->appliesTo($v))
            ->map(fn (ProductVariant $v) => [$v->weight_label, number_format((float) $v->base_price), number_format($offer->priceFrom((float) $v->base_price))])
            ->all());

        return self::SUCCESS;
    }

    private function endOffer(): int
    {
        $offer = Offer::with('product')->find((int) $this->argument('target'));
        if (! $offer) {
            return $this->invalid('رقم العرض غير موجود. اعرض العروض بـ: php artisan store:offer');
        }

        $offer->update(['is_active' => false]);
        $this->info("✔ أُوقف العرض #{$offer->id} ({$offer->product?->name_ar}).");

        return self::SUCCESS;
    }

    private function findProduct(string $target): ?Product
    {
        if ($target === '') {
            $this->error('اكتب المنتج بعد add. لعرض المنتجات: php artisan store:offer products');

            return null;
        }

        $query = Product::with('variants');
        $product = ctype_digit($target)
            ? (clone $query)->find((int) $target)
            : (clone $query)->where('slug', $target)->orWhere('name_ar', $target)->first();

        if ($product) {
            return $product;
        }

        $matches = (clone $query)->where('name_ar', 'ilike', '%' . $target . '%')->orWhere('name_en', 'ilike', '%' . $target . '%')->get();
        if ($matches->count() === 1) {
            return $matches->first();
        }

        $this->error($matches->isEmpty()
            ? "لا يوجد منتج «{$target}». لعرض المنتجات: php artisan store:offer products"
            : "أكثر من منتج يطابق «{$target}»: " . $matches->pluck('slug')->implode('، ') . ' — اكتب الـ slug بالضبط.');

        return null;
    }

    private function status(Offer $offer): string
    {
        return match (true) {
            ! $offer->is_active                                      => 'موقوف',
            $offer->starts_at->gt(now())                             => 'قادم',
            $offer->ends_at !== null && $offer->ends_at->lte(now())  => 'منتهٍ',
            default                                                  => 'ساري ✔',
        };
    }

    private function local(Carbon $time): string
    {
        return $time->copy()->timezone(config('store.timezone', 'Asia/Damascus'))->format('Y-m-d H:i');
    }

    private function invalid(string $message): int
    {
        $this->error($message);

        return self::INVALID;
    }
}
