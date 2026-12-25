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
 * الاستلام هو المكان الوحيد الذي يحسب الكلفة الحقيقية: (سعر الكراتين + حصتها من الشحن) ÷ القطع الصالحة،
 * ثم معدّل مرجّح مع الموجود بالمخزون. أول توريد يحل محل الكلفة التقديرية.
 */
class AdminSuppliers
{
    public const STATUSES = ['sent' => 'ناطرين جوابه', 'answered' => 'ناطرين البضاعة', 'received' => 'وصل', 'cancelled' => 'ملغى'];

    // ===== القراءة =====

    public function orders(string $status = 'all', int $perPage = 20): LengthAwarePaginator
    {
        return SupplyOrder::with('supplier', 'items')->when(isset(self::STATUSES[$status]), fn ($q) => $q->where('status', $status))
            ->orderByRaw("CASE status WHEN 'answered' THEN 0 WHEN 'sent' THEN 1 ELSE 2 END")->orderByDesc('id')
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
            'whatsapp'   => Arabic::whatsapp($order->supplier->phone, $this->letter($order)),
            'notes'      => $order->notes,
            'shipping'   => $order->shipping_cost,
            'asked'      => $order->items->sum(fn (SupplyOrderItem $i) => $i->cartons * $i->asked_price),
            'dates'      => array_filter(['انبعت' => Arabic::time($order->created_at), 'جاوب' => Arabic::time($order->answered_at), 'وصل' => Arabic::time($order->received_at)]),
            'lines'      => $order->items->map(fn (SupplyOrderItem $i) => [
                'id' => $i->id, 'name' => $i->variant->product->name_ar, 'size' => $i->variant->weight_label,
                'image' => ($image = $i->variant->image_url ?: $i->variant->product->image_url) ? asset($image) : null,
                'cartons' => $i->cartons, 'pack' => $i->carton_size, 'asked' => $i->asked_price, 'price' => $i->price(), 'answer' => $i->answer,
                'sell' => (float) $i->variant->base_price, 'good' => $i->good_pieces, 'arrived' => $i->received_cartons, 'cost' => $i->unit_cost,
            ])->all(),
        ];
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
            'whatsapp' => Arabic::whatsapp($supplier->phone, "مرحبا {$supplier->contact_name}، معك متجر عسل إسراء الملكي"),
            'prices'   => $supplier->prices->sortBy(fn ($p) => [$p->variant->product_id, $p->variant->sort_order])->map(fn (SupplierPrice $p) => [
                'id' => $p->id, 'name' => $p->variant->product->name_ar, 'size' => $p->variant->weight_label, 'pack' => $p->carton_size,
                'price' => $p->carton_price, 'unit' => $p->unitPrice(), 'sell' => (float) $p->variant->base_price,
            ])->values()->all(),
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

    /** الموردون الذين يمكن الطلب منهم. مع حجم معيّن: من عنده هذا الحجم فقط، الأرخص للقطعة أولاً */
    public function sellersOf(?int $variantId = null): array
    {
        return Supplier::where('is_active', true)->whereHas('prices', fn ($q) => $q->when($variantId, fn ($q) => $q->where('product_variant_id', $variantId)))->with('prices')->get()
            ->map(fn (Supplier $s) => ['id' => $s->id, 'name' => $s->name, 'unit' => $variantId ? $s->prices->firstWhere('product_variant_id', $variantId)?->unitPrice() : null])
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
            $need = (int) ceil(max(0, $monthly - $stock) / $p->carton_size);
            $mine = $p->product_variant_id === $wanted;

            return ['id' => $p->product_variant_id, 'name' => $p->variant->product->name_ar, 'size' => $p->variant->weight_label, 'stock' => $stock, 'sold' => $monthly,
                'pack' => $p->carton_size, 'price' => $p->carton_price, 'cartons' => $mine ? max(1, $need) : 0, 'need' => $need, 'mine' => $mine, 'low' => $stock <= config('store.low_stock')];
        })->sortBy(fn ($l) => [! $l['mine'], ! $l['low'], $l['stock']])->values()->all();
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
            'pieces'   => $lines->sum(fn (SupplyOrderItem $i) => $i->good_pieces ?? $i->cartons * $i->carton_size),
            'total'    => $lines->sum(fn (SupplyOrderItem $i) => ($i->received_cartons ?? $i->cartons) * $i->price()) + $order->shipping_cost,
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
        $lines = $order->items->map(fn (SupplyOrderItem $i) => "• {$i->variant->product->name_ar} {$i->variant->weight_label}: " . Arabic::count($i->cartons, 'كرتونة', 'كرتونتين', 'كراتين') . " ({$i->carton_size} قطعة) بـ {$money($i->asked_price)} ليرة للكرتونة");

        return "مرحبا، معك متجر عسل إسراء الملكي.\nبدنا طلبية رقم {$order->id}:\n" . $lines->implode("\n") . ($order->notes ? "\nملاحظة: {$order->notes}" : '') . "\nمنتظر جوابك على السعر والتوفر.";
    }

    // ===== الموردون وأسعارهم =====

    public function saveSupplier(?int $id, array $data): int
    {
        $supplier = $id === null ? new Supplier() : (Supplier::find($id) ?? $this->refuse('هالمورد مو موجود.'));
        $supplier->fill($data)->save();

        return $supplier->id;
    }

    /** يضيف حجماً لقائمة المورد، أو يعدّل سعره إن كان موجوداً */
    public function savePrice(int $supplierId, int $variantId, int $pack, float $price): string
    {
        Supplier::find($supplierId) ?? $this->refuse('هالمورد مو موجود.');
        $name = $this->sizeName($variantId) ?? $this->refuse('هالحجم مو موجود.');
        SupplierPrice::updateOrCreate(['supplier_id' => $supplierId, 'product_variant_id' => $variantId], ['carton_size' => $pack, 'carton_price' => $price]);

        return "انحفظ سعر {$name}.";
    }

    /** @param array<int, array{pack:int, price:float, remove:bool}> $rows */
    public function savePrices(int $supplierId, array $rows): string
    {
        DB::transaction(function () use ($supplierId, $rows) {
            foreach (SupplierPrice::where('supplier_id', $supplierId)->whereKey(array_keys($rows))->get() as $price) {
                $row = $rows[$price->id];
                $row['remove'] ? $price->delete() : $price->update(['carton_size' => $row['pack'], 'carton_price' => $row['price']]);
            }
        });

        return 'انحفظت قائمة الأسعار.';
    }

    // ===== طلب التوريد =====

    /** @param array<int, array{cartons:int, price:float}> $lines الحجم ← الكمية وسعر الكرتونة */
    public function place(int $supplierId, array $lines, ?string $notes, User $admin): int
    {
        $lines = array_filter($lines, fn ($l) => $l['cartons'] > 0);
        if (! $lines) {
            $this->refuse('اكتب عدد الكراتين لصنف واحد على الأقل.');
        }

        return DB::transaction(function () use ($supplierId, $lines, $notes, $admin) {
            $supplier = Supplier::where('is_active', true)->find($supplierId) ?? $this->refuse('هالمورد مو موجود أو موقوف.');
            $prices = $supplier->prices()->whereIn('product_variant_id', array_keys($lines))->get()->keyBy('product_variant_id');
            if ($prices->count() !== count($lines)) {
                $this->refuse('في صنف مو موجود بقائمة أسعار هالمورد. حدّث الصفحة.');
            }
            $order = SupplyOrder::create(['supplier_id' => $supplier->id, 'created_by' => $admin->id, 'status' => 'sent', 'notes' => $notes]);
            foreach ($lines as $variantId => $line) {
                $order->items()->create(['product_variant_id' => $variantId, 'cartons' => $line['cartons'], 'carton_size' => $prices[$variantId]->carton_size, 'asked_price' => $line['price']]);
            }

            return $order->id;
        });
    }

    /**
     * جواب المورد، مرة واحدة: موافق، أو سعر آخر، أو غير متوفر لكل صنف.
     *
     * @param array<int, array{answer:string, price:?float}> $answers
     */
    public function answer(int $id, array $answers): string
    {
        return $this->locked($id, 'sent', function (SupplyOrder $order) use ($answers) {
            foreach ($order->items as $item) {
                $said = $answers[$item->id] ?? $this->refuse('سجّل جواب المورد لكل الأصناف.');
                if ($said['answer'] === 'other_price' && ! $said['price']) {
                    $this->refuse('اكتب السعر الجديد للصنف اللي سعره تغيّر.');
                }
                $item->update(['answer' => $said['answer'], 'final_price' => match ($said['answer']) { 'agreed' => $item->asked_price, 'other_price' => $said['price'], default => null }]);
                if ($said['answer'] !== 'unavailable') {   // قائمة المورد تبقى على آخر سعر متفق عليه
                    SupplierPrice::where('supplier_id', $order->supplier_id)->where('product_variant_id', $item->product_variant_id)->update(['carton_price' => $item->final_price]);
                }
            }
            if ($order->items->every(fn ($i) => $i->answer === 'unavailable')) {
                $order->update(['status' => 'cancelled', 'answered_at' => now()]);

                return "ولا صنف متوفر عند {$order->supplier->name}، فانلغى الطلب #{$order->id}.";
            }
            $order->update(['status' => 'answered', 'answered_at' => now()]);

            return "تسجّل جواب {$order->supplier->name}. لما توصل البضاعة سجّل الاستلام.";
        });
    }

    /**
     * استلام البضاعة: يزيد المخزون ويحسب كلفة القطعة.
     *
     * @param array<int, array{cartons:int, good:int}> $lines
     */
    public function receive(int $id, array $lines, float $shipping): string
    {
        return $this->locked($id, 'answered', function (SupplyOrder $order) use ($lines, $shipping) {
            $items = $order->items->where('answer', '!=', 'unavailable')->keyBy('id');
            foreach ($items as $item) {
                $got = $lines[$item->id] ?? $this->refuse('سجّل شو وصل من كل صنف.');
                if ($got['good'] > $got['cartons'] * $item->carton_size) {
                    $this->refuse('القطع الصالحة أكتر من يلي بالكراتين. راجع الأرقام.');
                }
            }
            $costs = self::unitCosts($items->map(fn (SupplyOrderItem $i) => ['paid' => $lines[$i->id]['cartons'] * $i->price(), 'good' => $lines[$i->id]['good']])->all(), $shipping);
            if ($items->sum(fn ($i) => $lines[$i->id]['good']) === 0) {
                $this->refuse('ما وصل ولا قطعة صالحة. إذا الطلبية ما وصلت ألغيها.');
            }

            $variants = ProductVariant::whereKey($items->pluck('product_variant_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            foreach ($items as $item) {
                $good = $lines[$item->id]['good'];
                $item->update(['received_cartons' => $lines[$item->id]['cartons'], 'good_pieces' => $good, 'unit_cost' => $costs[$item->id]]);
                if ($good > 0) {
                    $v = $variants[$item->product_variant_id];
                    $v->update(['cost_price' => $this->average($v, $good, $costs[$item->id]), 'stock_quantity' => $v->stock_quantity + $good]);
                }
            }
            $order->update(['status' => 'received', 'received_at' => now(), 'shipping_cost' => $shipping]);

            return 'انضافت ' . Arabic::count($items->sum('good_pieces'), 'قطعة', 'قطعتين', 'قطع') . ' للمخزون، وتحدّثت الكلفة.';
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
     * كلفة القطعة الصالحة لكل صنف. الشحن يتوزع حسب قيمة الصنف (صنف بنصف قيمة الطلبية يحمل نصف الشحن)،
     * والقطع التالفة ترفع كلفة الباقي لأننا دفعنا ثمنها.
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
