<?php

namespace App\Services\Admin;

use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\SupplierPrice;
use App\Models\SupplyOrder;
use App\Models\SupplyOrderItem;
use App\Models\User;
use App\Support\Arabic;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * الموردون: قائمة أسعار كل مورد، طلب التوريد، جوابه مرة واحدة (بلا مبازرة)، والاستلام.
 * المورد يجاوب من صفحته الخاصة (رابط بلا حساب)، أو يسجّل الأدمن جوابه إن جاوب بالهاتف.
 * الوحدة واحدة من الطلب للمخزون للكلفة: المرطبان.
 * سعر آخر من صفحة المورد ينتظر موافقة الأدمن (priced).
 * الاستلام هو المكان الوحيد الذي يحسب الكلفة الحقيقية: (سعر المرطبانات + حصتها من الشحن) ÷ السليم منها،
 * ثم معدّل مرجّح مع الموجود بالمخزون. أول توريد يحل محل الكلفة التقديرية.
 */
class AdminSuppliers
{
    public const STATUSES = ['sent' => 'ناطرين جوابه', 'priced' => 'سعر جديد بدو موافقتك', 'answered' => 'ناطرين البضاعة', 'received' => 'وصل', 'cancelled' => 'ملغى'];

    /** الحالات نفسها كما يراها المورد في صفحته */
    private const FOR_SUPPLIER = ['sent' => 'بدو جوابك', 'priced' => 'ناطر موافقة المتجر', 'answered' => 'متفقين', 'received' => 'المتجر استلمها', 'cancelled' => 'ملغى'];

    // ===== القراءة =====

    public function orders(string $status = 'all', int $perPage = 20): LengthAwarePaginator
    {
        return SupplyOrder::with('supplier', 'items')->when(isset(self::STATUSES[$status]), fn ($q) => $q->where('status', $status))
            ->orderByRaw("CASE status WHEN 'priced' THEN 0 WHEN 'answered' THEN 1 WHEN 'sent' THEN 2 ELSE 3 END")->orderByDesc('id')
            ->paginate($perPage)->withQueryString()->through(fn (SupplyOrder $o) => $this->orderRow($o));
    }

    /** @return array<string, int> */
    public function counts(): array
    {
        $by = SupplyOrder::groupBy('status')->selectRaw('status, COUNT(*) AS n')->pluck('n', 'status');

        return ['all' => (int) $by->sum()] + collect(self::STATUSES)->map(fn ($l, $s) => (int) ($by[$s] ?? 0))->all() + ['suppliers' => Supplier::count()];
    }

    public function order(int $id): ?array
    {
        $order = SupplyOrder::with('supplier', 'items.variant.product')->find($id);
        if (! $order) {
            return null;
        }

        return $this->orderRow($order) + [
            'supplierId' => $order->supplier_id,
            'phone'      => $order->supplier->phone,
            'whatsapp'   => $this->whatsapp($order->supplier, $this->letter($order)),
            'reachable'  => Arabic::whatsapp($order->supplier->phone, '') !== null,
            'url'        => $this->pageUrl($order->supplier) . "#order-{$order->id}",
            'view'       => route('supplier.page', $order->supplier->token) . "#order-{$order->id}",
            'online'     => $this->online(),
            'by'         => $order->answered_by,
            'notes'      => $order->notes,
            'shipping'   => $order->shipping_cost,
            'asked'      => $order->items->sum(fn (SupplyOrderItem $i) => $i->quantity * $i->asked_price),
            'dates'      => array_filter(['انبعت' => Arabic::time($order->created_at), 'جاوب' => Arabic::time($order->answered_at), 'وصل' => Arabic::time($order->received_at)]),
            'lines'      => $order->items->map(fn (SupplyOrderItem $i) => $this->line($i) + [
                'sell' => (float) $i->variant->base_price, 'good' => $i->good_quantity, 'arrived' => $i->received_quantity, 'cost' => $i->unit_cost,
            ])->all(),
        ];
    }

    /** @return list<array{id:int, name:string, text:string, at:\Carbon\CarbonInterface, handled:bool}> أجوبة وصلت من صفحات الموردين، لتنبيهات اللوحة */
    public function answers(int $limit): array
    {
        return SupplyOrder::with('supplier', 'items')->where('answered_by', 'supplier')->latest('answered_at')->limit($limit)->get()->map(function (SupplyOrder $o) {
            $said = fn (string $answer) => $o->items->contains(fn (SupplyOrderItem $i) => $i->answer === $answer);
            $none = $o->items->every(fn (SupplyOrderItem $i) => $i->answer === 'unavailable');

            return ['id' => $o->id, 'name' => $o->supplier->name, 'at' => $o->answered_at,
                'text' => match (true) {
                    $none                    => 'ما عنده ولا صنف من الطلبية',
                    $o->status === 'priced'  => 'عطى سعر تاني، بدو موافقتك',
                    $said('other_price')     => 'عطى سعر تاني',
                    $said('unavailable')     => 'وافق على قسم من الطلبية',
                    default                  => 'وافق على الطلبية',
                },
                // خلص دور الأدمن: قبل السعر، أو استلم البضاعة، أو ألغى الطلب بنفسه
                'handled' => $o->status === 'received' || ($o->status === 'cancelled' && ! $none) || ($o->status === 'answered' && $said('other_price')),
            ];
        })->all();
    }

    /** @return Collection<int, array> */
    public function suppliers(): Collection
    {
        return Supplier::withCount('prices', 'orders')->orderByDesc('is_active')->orderBy('name')->get()->map(fn (Supplier $s) => $this->supplierRow($s));
    }

    public function supplier(int $id): ?array
    {
        $supplier = Supplier::withCount('prices', 'orders')->with('prices.variant.product')->find($id);

        return $supplier ? $this->supplierRow($supplier) + [
            'contact'  => $supplier->contact_name,
            'notes'    => $supplier->notes,
            'url'      => $this->pageUrl($supplier),
            'view'     => route('supplier.page', $supplier->token),
            'online'   => $this->online(),
            'reachable' => Arabic::whatsapp($supplier->phone, '') !== null,
            'whatsapp' => $this->whatsapp($supplier, "{$this->hello($supplier)}\nهي صفحتك عنا، منها بتجاوب على طلباتنا وبتعدّل أسعارك، بلا تسجيل:\n" . $this->pageUrl($supplier) . $this->visitNote()),
            'prices'   => $this->priceRows($supplier, fn (SupplierPrice $p) => ['sell' => (float) $p->variant->base_price]),
            'orders'   => $supplier->orders()->with('supplier', 'items')->latest('id')->limit(5)->get()->map(fn (SupplyOrder $o) => $this->orderRow($o))->all(),
        ] : null;
    }

    /** @return array<string, array<int, string>> المنتج ← أحجامه التي ليست بقائمة هذا المورد بعد */
    public function sizesFor(int $supplierId): array
    {
        return ProductVariant::with('product')->whereNotIn('id', SupplierPrice::where('supplier_id', $supplierId)->pluck('product_variant_id'))
            ->get()->sortBy(fn ($v) => [$v->product->category_id, $v->product->sort_order, $v->sort_order])
            ->groupBy(fn (ProductVariant $v) => $v->product->name_ar)->map(fn (Collection $sizes) => $sizes->pluck('weight_label', 'id')->all())->all();
    }

    /** الموردون الذين يمكن الطلب منهم. مع حجم معيّن: من عنده هذا الحجم فقط، الأرخص أولاً */
    public function sellersOf(?int $variantId = null): array
    {
        return Supplier::where('is_active', true)->whereHas('prices', fn ($q) => $q->when($variantId, fn ($q) => $q->where('product_variant_id', $variantId)))->with('prices')->get()
            ->map(fn (Supplier $s) => ['id' => $s->id, 'name' => $s->name, 'unit' => $variantId ? $s->prices->firstWhere('product_variant_id', $variantId)?->unit_price : null])
            ->sortBy(fn ($s) => [$s['unit'] ?? 0, $s['name']])->values()->all();
    }

    public function sizeName(int $variantId): ?string
    {
        $v = ProductVariant::with('product')->find($variantId);

        return $v ? "{$v->product->name_ar}، {$v->weight_label}" : null;
    }

    /** سطور نموذج الطلب: قائمة أسعار المورد مع الموجود، والمباع آخر 30 يوم، واقتراح كمية */
    public function orderLines(int $supplierId, ?int $wanted = null): array
    {
        $sold = OrderItem::join('orders', 'orders.id', '=', 'order_items.order_id')->where('orders.order_status', '<>', 'cancelled')->where('orders.created_at', '>=', now()->subDays(30))
            ->groupBy('product_variant_id')->selectRaw('product_variant_id, SUM(quantity) AS n')->pluck('n', 'product_variant_id');

        return SupplierPrice::with('variant.product')->where('supplier_id', $supplierId)->get()->map(function (SupplierPrice $p) use ($sold, $wanted) {
            $monthly = (int) ($sold[$p->product_variant_id] ?? 0);
            $stock = (int) $p->variant->stock_quantity;
            // ما يكفي شهراً بنفس وتيرة البيع
            $need = max(0, $monthly - $stock);
            $mine = $p->product_variant_id === $wanted;

            return ['id' => $p->product_variant_id, 'name' => $p->variant->product->name_ar, 'size' => $p->variant->weight_label, 'stock' => $stock, 'sold' => $monthly,
                'price' => $p->unit_price, 'quantity' => $mine ? max(1, $need) : 0, 'need' => $need, 'mine' => $mine, 'low' => $stock <= config('store.low_stock')];
        })->sortBy(fn ($l) => [! $l['mine'], ! $l['low'], $l['stock']])->values()->all();
    }

    // ===== صفحة المورد =====

    /** ما يراه المورد من رابطه. لا تدخل هنا أسعار البيع ولا المخزون ولا الكلفة */
    public function portal(string $token): ?array
    {
        $supplier = Supplier::with('prices.variant.product')->where('token', $token)->first();
        if (! $supplier) {
            return null;
        }
        $orders = $supplier->orders()->with('supplier', 'items.variant.product')
            ->orderByRaw("CASE WHEN status = 'sent' THEN 0 WHEN status IN ('priced', 'answered') THEN 1 ELSE 2 END")->orderByDesc('id')->limit(10)->get();
        $page = [
            'name'   => $supplier->name,
            'person' => $supplier->contact_name ?: $supplier->name,
            'orders' => $orders->map(fn (SupplyOrder $o) => [
                'id' => $o->id, 'status' => $o->status, 'label' => self::FOR_SUPPLIER[$o->status], 'date' => Arabic::time($o->created_at), 'notes' => $o->notes,
                'total' => $this->orderRow($o)['total'] - $o->shipping_cost, 'lines' => $o->items->map(fn (SupplyOrderItem $i) => $this->line($i))->all(),
            ])->all(),
            'prices' => $this->priceRows($supplier),
        ];

        return $page + ['stamp' => md5(json_encode([$orders->map(fn ($o) => [$o->id, $o->status]), $page['prices']]))];
    }

    public function supplierByToken(string $token): ?int
    {
        return Supplier::where('token', $token)->value('id');
    }

    /** الرابط الذي يُرسل للمورد: على عنوان الإنترنت إن كان مضبوطاً */
    private function pageUrl(Supplier $supplier): string
    {
        $public = config('store.public_url');

        return $public ? $public . route('supplier.page', $supplier->token, false) : route('supplier.page', $supplier->token);
    }

    private function tunnel(): bool
    {
        return str_contains((string) config('store.public_url'), '.ngrok');
    }

    /** نفق ngrok المجاني يعرض صفحة إنكليزية قبل الموقع أول مرة */
    private function visitNote(): string
    {
        return $this->tunnel() ? "\n(إذا طلعتلك صفحة إنكليزي اكبس Visit Site)" : '';
    }

    /** هل يفتح الرابط الآن على جوال المورد؟ النفق يعمل على هذا الجهاز ولوحته على المنفذ 4040 */
    private function online(): bool
    {
        if (! $this->tunnel()) {
            return (bool) config('store.public_url') || ! in_array(request()->getHost(), ['127.0.0.1', 'localhost'], true);
        }
        $open = @fsockopen('127.0.0.1', 4040, $code, $error, 0.2);

        return $open && fclose($open);
    }

    /** بلا رقم صالح: واتساب يفتح ويختار الأدمن المورد من جهات اتصاله */
    private function whatsapp(Supplier $supplier, string $text): string
    {
        return Arabic::whatsapp($supplier->phone, $text) ?? 'https://wa.me/?text=' . rawurlencode($text);
    }

    private function hello(Supplier $supplier): string
    {
        return 'مرحبا ' . ($supplier->contact_name ?: $supplier->name) . '، معك متجر عسل إسراء الملكي.';
    }

    /** @param ?\Closure(SupplierPrice): array $more حقول إضافية للأدمن فقط */
    private function priceRows(Supplier $supplier, ?\Closure $more = null): array
    {
        return $supplier->prices->sortBy(fn ($p) => [$p->variant->product_id, $p->variant->sort_order])->map(fn (SupplierPrice $p) => [
            'id' => $p->id, 'name' => $p->variant->product->name_ar, 'size' => $p->variant->weight_label, 'price' => $p->unit_price,
        ] + ($more ? $more($p) : []))->values()->all();
    }

    private function line(SupplyOrderItem $i): array
    {
        $image = $i->variant->image_url ?: $i->variant->product->image_url;

        return [
            'id' => $i->id, 'name' => $i->variant->product->name_ar, 'size' => $i->variant->weight_label, 'image' => $image ? asset($image) : null,
            'quantity' => $i->quantity, 'asked' => $i->asked_price, 'price' => $i->price(), 'answer' => $i->answer,
        ];
    }

    private function orderRow(SupplyOrder $order): array
    {
        $lines = $order->items->reject(fn (SupplyOrderItem $i) => $i->answer === 'unavailable');

        return [
            'id'       => $order->id,
            'supplier' => $order->supplier->name,
            'status'   => $order->status,
            'label'    => self::STATUSES[$order->status],
            'when'     => Arabic::ago($order->created_at),
            'jars'     => $lines->sum(fn (SupplyOrderItem $i) => $i->good_quantity ?? $i->quantity),
            'total'    => $lines->sum(fn (SupplyOrderItem $i) => ($i->received_quantity ?? $i->quantity) * $i->price()) + $order->shipping_cost,
        ];
    }

    private function supplierRow(Supplier $s): array
    {
        return ['id' => $s->id, 'name' => $s->name, 'phone' => (string) $s->phone, 'city' => $s->city, 'active' => $s->is_active, 'items' => (int) $s->prices_count, 'count' => (int) $s->orders_count];
    }

    /** نص واتساب الجاهز للمورد */
    private function letter(SupplyOrder $order): string
    {
        $money = fn (float $n) => number_format($n, fmod($n, 1) ? 2 : 0);
        $lines = $order->items->map(fn (SupplyOrderItem $i) => "• {$i->variant->product->name_ar} {$i->variant->weight_label}: " . Arabic::jars($i->quantity) . "، المرطبان بـ {$money($i->asked_price)} ليرة");

        return "{$this->hello($order->supplier)}\nبدنا طلبية رقم {$order->id}:\n" . $lines->implode("\n") . ($order->notes ? "\nملاحظة: {$order->notes}" : '')
            . "\n\nجاوبنا من هون، بلا تسجيل:\n" . $this->pageUrl($order->supplier) . "#order-{$order->id}" . $this->visitNote();
    }

    // ===== الموردون وأسعارهم =====

    public function saveSupplier(?int $id, array $data): int
    {
        $supplier = $id === null ? new Supplier() : (Supplier::find($id) ?? $this->refuse('هالمورد مو موجود.'));
        $supplier->fill($data)->save();

        return $supplier->id;
    }

    /** يضيف حجماً لقائمة المورد، أو يعدّل سعره إن كان موجوداً */
    public function savePrice(int $supplierId, int $variantId, float $price): string
    {
        Supplier::find($supplierId) ?? $this->refuse('هالمورد مو موجود.');
        $name = $this->sizeName($variantId) ?? $this->refuse('هالحجم مو موجود.');
        SupplierPrice::updateOrCreate(['supplier_id' => $supplierId, 'product_variant_id' => $variantId], ['unit_price' => $price]);

        return "انحفظ سعر {$name}.";
    }

    /** @param array<int, array{price:float, remove:bool}> $rows */
    public function savePrices(int $supplierId, array $rows): string
    {
        DB::transaction(function () use ($supplierId, $rows) {
            foreach (SupplierPrice::where('supplier_id', $supplierId)->whereKey(array_keys($rows))->get() as $price) {
                $row = $rows[$price->id];
                $row['remove'] ? $price->delete() : $price->update(['unit_price' => $row['price']]);
            }
        });

        return 'انحفظت قائمة الأسعار.';
    }

    // ===== طلب التوريد =====

    /** @param array<int, array{quantity:int, price:float}> $lines الحجم ← كم مرطبان وسعر الواحد */
    public function place(int $supplierId, array $lines, ?string $notes, User $admin): int
    {
        $lines = array_filter($lines, fn ($l) => $l['quantity'] > 0);
        if (! $lines) {
            $this->refuse('اكتب كم مرطبان بدك من صنف واحد على الأقل.');
        }

        return DB::transaction(function () use ($supplierId, $lines, $notes, $admin) {
            $supplier = Supplier::where('is_active', true)->find($supplierId) ?? $this->refuse('هالمورد مو موجود أو موقوف.');
            if ($supplier->prices()->whereIn('product_variant_id', array_keys($lines))->count() !== count($lines)) {
                $this->refuse('في صنف مو موجود بقائمة أسعار هالمورد. حدّث الصفحة.');
            }
            $order = SupplyOrder::create(['supplier_id' => $supplier->id, 'created_by' => $admin->id, 'status' => 'sent', 'notes' => $notes]);
            foreach ($lines as $variantId => $line) {
                $order->items()->create(['product_variant_id' => $variantId, 'quantity' => $line['quantity'], 'asked_price' => $line['price']]);
            }

            return $order->id;
        });
    }

    /**
     * جواب المورد، مرة واحدة: موافق، أو سعر آخر، أو غير متوفر لكل صنف.
     * $from = رقم المورد إذا جاوب بنفسه من صفحته. بدونه الأدمن هو من سجّل الجواب، فالسعر الآخر متفق عليه أصلاً.
     *
     * @param array<int, array{answer:string, price:?float}> $answers
     */
    public function answer(int $id, array $answers, ?int $from = null): string
    {
        return $this->locked($id, $from ? null : 'sent', function (SupplyOrder $order) use ($answers, $from) {
            if ($from !== null && $order->supplier_id !== $from) {
                $this->refuse('هالطلب مو إلك.');
            }
            if ($order->status !== 'sent') {
                $this->refuse($order->status === 'cancelled' ? "الطلب #{$order->id} انلغى." : "جوابك على الطلب #{$order->id} واصلنا من قبل.");
            }
            foreach ($order->items as $item) {
                $said = $answers[$item->id] ?? $this->refuse('لازم جواب لكل صنف.');
                if ($said['answer'] === 'other_price' && ! $said['price']) {
                    $this->refuse('اكتب السعر الجديد للصنف اللي سعره تغيّر.');
                }
                if ($said['answer'] === 'other_price' && $said['price'] === $item->asked_price) {
                    $said['answer'] = 'agreed';   // كتب السعر المطلوب نفسه
                }
                $item->update(['answer' => $said['answer'], 'final_price' => match ($said['answer']) { 'agreed' => $item->asked_price, 'other_price' => $said['price'], default => null }]);
                if ($said['answer'] !== 'unavailable') {   // قائمة المورد تبقى على آخر سعر متفق عليه
                    SupplierPrice::where('supplier_id', $order->supplier_id)->where('product_variant_id', $item->product_variant_id)->update(['unit_price' => $item->final_price]);
                }
            }
            $none = $order->items->every(fn ($i) => $i->answer === 'unavailable');
            $priced = $from !== null && $order->items->contains(fn ($i) => $i->answer === 'other_price');
            $order->update(['status' => $none ? 'cancelled' : ($priced ? 'priced' : 'answered'), 'answered_at' => now(), 'answered_by' => $from ? 'supplier' : 'admin']);

            return $from === null
                ? ($none ? "ولا صنف متوفر عند {$order->supplier->name}، فانلغى الطلب #{$order->id}." : "تسجّل جواب {$order->supplier->name}. لما توصل البضاعة سجّل الاستلام.")
                : 'وصل جوابك للمتجر، شكرًا إلك.';
        });
    }

    /** الأدمن يوافق على السعر الآخر الذي طلبه المورد من صفحته */
    public function accept(int $id): string
    {
        return $this->locked($id, 'priced', function (SupplyOrder $order) {
            $order->update(['status' => 'answered']);

            return "وافقت على سعر {$order->supplier->name}، وصار مكتوب عنده بصفحته. لما توصل البضاعة سجّل الاستلام.";
        });
    }

    /**
     * استلام البضاعة: يزيد المخزون ويحسب كلفة المرطبان.
     *
     * @param array<int, array{arrived:int, good:int}> $lines كم وصل، وكم منه سليم
     */
    public function receive(int $id, array $lines, float $shipping): string
    {
        return $this->locked($id, 'answered', function (SupplyOrder $order) use ($lines, $shipping) {
            $items = $order->items->where('answer', '!=', 'unavailable')->keyBy('id');
            foreach ($items as $item) {
                $got = $lines[$item->id] ?? $this->refuse('سجّل شو وصل من كل صنف.');
                if ($got['good'] > $got['arrived']) {
                    $this->refuse('السليم أكتر من اللي وصل. راجع الأرقام.');
                }
            }
            $costs = self::unitCosts($items->map(fn (SupplyOrderItem $i) => ['paid' => $lines[$i->id]['arrived'] * $i->price(), 'good' => $lines[$i->id]['good']])->all(), $shipping);
            if ($items->sum(fn ($i) => $lines[$i->id]['good']) === 0) {
                $this->refuse('ما وصل ولا مرطبان سليم. إذا الطلبية ما وصلت ألغيها.');
            }

            $variants = ProductVariant::whereKey($items->pluck('product_variant_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            foreach ($items as $item) {
                $good = $lines[$item->id]['good'];
                $item->update(['received_quantity' => $lines[$item->id]['arrived'], 'good_quantity' => $good, 'unit_cost' => $costs[$item->id]]);
                if ($good > 0) {
                    $v = $variants[$item->product_variant_id];
                    $v->update(['cost_price' => $this->average($v, $good, $costs[$item->id]), 'stock_quantity' => $v->stock_quantity + $good]);
                }
            }
            $order->update(['status' => 'received', 'received_at' => now(), 'shipping_cost' => $shipping]);

            return 'زاد المخزون ' . Arabic::jars($items->sum('good_quantity')) . '، وتحدّثت الكلفة.';
        });
    }

    public function cancel(int $id): string
    {
        return $this->locked($id, null, function (SupplyOrder $order) {
            if (! in_array($order->status, SupplyOrder::OPEN, true)) {
                $this->refuse("طلب التوريد #{$order->id} خالص، ما بينلغى.");
            }
            $order->update(['status' => 'cancelled']);

            return "انلغى طلب التوريد #{$order->id}.";
        });
    }

    /**
     * كلفة المرطبان السليم لكل صنف. الشحن يتوزع حسب قيمة الصنف (صنف بنصف قيمة الطلبية يحمل نصف الشحن)،
     * والتالف يرفع كلفة الباقي لأننا دفعنا ثمنها.
     *
     * @param array<int, array{paid:float, good:int}> $lines
     * @return array<int, ?float>
     */
    public static function unitCosts(array $lines, float $shipping): array
    {
        $carrying = array_filter($lines, fn ($l) => $l['good'] > 0);
        $value = array_sum(array_column($carrying, 'paid'));

        return array_map(fn ($l) => $l['good'] > 0
            ? round(($l['paid'] + ($value > 0 ? $shipping * $l['paid'] / $value : 0)) / $l['good'], 2) : null, $lines);
    }

    /** معدّل مرجّح مع الموجود. الكلفة التقديرية لا تدخل بالمعدّل: أول كلفة حقيقية تحل محلها */
    private function average(ProductVariant $v, int $good, float $cost): float
    {
        $old = max(0, (int) $v->stock_quantity);

        return $v->costIsEstimated() || $old === 0 ? $cost : round(($old * (float) $v->cost_price + $good * $cost) / ($old + $good), 2);
    }

    private function locked(int $id, ?string $status, \Closure $change): string
    {
        return DB::transaction(function () use ($id, $status, $change) {
            $order = SupplyOrder::whereKey($id)->lockForUpdate()->first() ?? $this->refuse("ما في طلب توريد برقم #{$id}.");
            if ($status !== null && $order->status !== $status) {
                $this->refuse("طلب التوريد #{$id} حالته هلأ «" . self::STATUSES[$order->status] . '».');
            }

            return $change($order->load('items', 'supplier'));
        });
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['supply' => $message]);
    }
}
