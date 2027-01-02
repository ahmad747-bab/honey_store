<?php

namespace App\Services\Admin;

use App\Models\BusinessProfile;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusEvent;
use App\Models\ProductVariant;
use App\Models\SupplyOrder;
use App\Models\SupportMessage;
use App\Services\MobileApp\AppCourier;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * أرقام لوحة الإدارة: عدّادات القائمة الجانبية والصفحة الرئيسية.
 * "اليوم" بتوقيت المتجر (دمشق)، والأوقات في القاعدة UTC. الطلبات الملغاة لا تدخل في المبيعات.
 */
class AdminBoard
{
    public function __construct(private readonly AdminOrders $orders, private readonly AppCourier $courier)
    {
    }

    /** @return array{orders:int, products:int, business:int, messages:int, couriers:int, suppliers:int} ما ينتظر الأدمن في كل قسم */
    public function counts(): array
    {
        return [
            'orders'   => Order::where('order_status', 'pending')->count(),
            'products' => ProductVariant::where('is_active', true)->where('stock_quantity', 0)
                ->whereHas('product', fn ($q) => $q->where('is_active', true))->count(),
            'business' => BusinessProfile::sent()->where('approval_status', 'pending')->whereNull('info_requested_at')->count(),
            'messages' => SupportMessage::where('status', 'new')->count(),
            'couriers' => Order::where('order_status', 'preparing')->whereHas('delivery', fn ($q) => $q->whereNull('courier_id'))->count(),   // عم تتجهّز بلا مندوب
            'suppliers' => SupplyOrder::whereIn('status', SupplyOrder::OPEN)->count(),   // طلبات توريد لسا مفتوحة
        ];
    }

    public function home(): array
    {
        $today = $this->today();
        $days = $this->salesByDay($today->subDays(59));
        $sales = $days[$today->toDateString()] ?? ['sales' => 0.0, 'orders' => 0];
        $yesterday = $days[$today->subDay()->toDateString()]['sales'] ?? 0;

        return [
            'date'   => $today->locale('ar_SY')->translatedFormat('l j F Y'),
            'today'  => $sales + ['diff' => $yesterday > 0 ? (int) round(($sales['sales'] / $yesterday - 1) * 100) : null],
            'stages' => $this->stages($today),
            'week'   => $this->bars(collect(range(6, 0))->map(fn ($i) => [
                $i === 0 ? 'اليوم' : $today->subDays($i)->locale('ar')->translatedFormat('l'), $days[$today->subDays($i)->toDateString()]['sales'] ?? 0,
            ])),   // أعمدة الأسبوع في التطبيق
            'trends' => ['week' => SalesTrend::read($days, $today, 7), 'month' => SalesTrend::read($days, $today, 30)],
            'latest' => $this->orders->latest(5),
            'best'   => $this->bestSellers($today->subDays(6)),
        ];
    }

    /**
     * «مكتبي»: ما ينتظر قراراً من الأدمن، الأهم أولاً. الصفر لا يظهر.
     *
     * @return list<array{key:string, count:int, label:string, route:string, query:array}>
     */
    public function desk(): array
    {
        $orders = $this->orders->counts();
        $waiting = $this->counts();

        return array_values(array_filter([
            ['key' => 'orders', 'count' => $orders['pending'], 'label' => 'طلبات جديدة ناطرة تجهيز', 'route' => 'admin.orders', 'query' => ['status' => 'pending']],
            ['key' => 'unpaid', 'count' => $orders['unpaid'], 'label' => 'دفعات شام كاش بدها تأكيد', 'route' => 'admin.orders', 'query' => ['status' => 'unpaid']],
            ['key' => 'refund', 'count' => $orders['refund'], 'label' => 'طلبات ملغاة لازم ترجّع مصاريها', 'route' => 'admin.orders', 'query' => ['status' => 'refund']],
            ['key' => 'failed', 'count' => $orders['failed'], 'label' => 'طلبات ما قدر المندوب يسلّمها', 'route' => 'admin.orders', 'query' => ['status' => 'failed']],
            ['key' => 'late', 'count' => $orders['late'], 'label' => 'طلبات متأخرة', 'route' => 'admin.orders', 'query' => ['status' => 'late']],
            ['key' => 'handover', 'count' => $orders['preparing'], 'label' => 'طلبات ناطرة تطلع مع مندوب', 'route' => 'admin.orders', 'query' => ['status' => 'preparing']],
            ['key' => 'business', 'count' => $waiting['business'], 'label' => 'تجار وصيادلة ناطرين موافقة', 'route' => 'admin.business', 'query' => ['status' => 'pending']],
            ['key' => 'supply', 'count' => SupplyOrder::where('status', 'priced')->count(), 'label' => 'موردين عطوا سعر تاني', 'route' => 'admin.suppliers', 'query' => ['status' => 'priced']],
            ['key' => 'messages', 'count' => $waiting['messages'], 'label' => 'رسايل ما انقرت', 'route' => 'admin.messages', 'query' => []],
            ['key' => 'products', 'count' => $waiting['products'], 'label' => 'أحجام خلصت من المخزون', 'route' => 'admin.products', 'query' => ['status' => 'out']],
        ], fn (array $task) => $task['count'] > 0));
    }

    /** رقم آخر طلب: قسم الأدمن في التطبيق يعرف منه الطلبات الجديدة */
    public function newestOrder(): int
    {
        return (int) Order::max('id');
    }

    /** بصمة ما تعرضه اللوحة: إذا تغيّرت فالصفحة المفتوحة تحدّث نفسها */
    public function stamp(): string
    {
        return md5(json_encode([
            $this->today()->toDateString(),
            $this->orders->counts(),
            $this->counts(),
            OrderStatusEvent::max('id'),
            $this->courier->lastMove(),
            DB::selectOne("SELECT COUNT(*) FILTER (WHERE status <> 'pending') AS n, MAX(sent_at) AS sent, MAX(not_found_at) AS missing FROM payments"),
            DB::selectOne("SELECT MAX(assigned_at) AS at, COUNT(courier_id) AS n, COUNT(*) FILTER (WHERE delivery_status = 'arrived') AS here FROM deliveries"),
            DB::selectOne("SELECT COUNT(*) AS n, COUNT(license_document_url) AS files, SUM(jsonb_array_length(COALESCE(reviews, '[]'))) AS steps, MAX(application->>'submittedAt') AS sent, md5(string_agg(COALESCE(reference_number, ''), ',' ORDER BY id)) AS numbers FROM business_profiles"),
            DB::selectOne("SELECT md5(string_agg(CONCAT_WS(',', id, base_price, stock_quantity, cost_price, is_active), ';' ORDER BY id)) AS sizes FROM product_variants"),
            DB::selectOne("SELECT md5(string_agg(CONCAT_WS(',', id, name_ar, image_url, is_active), ';' ORDER BY id)) AS products FROM products"),
            DB::selectOne("SELECT (SELECT MAX(id) FROM courier_settlements) AS cash, (SELECT md5(string_agg(CONCAT_WS(',', id, first_name, last_name, phone, is_active), ';' ORDER BY id)) FROM users WHERE role = 'courier') AS couriers, (SELECT CONCAT(COUNT(*), MAX(id), MAX(updated_at)) FROM support_messages) AS messages"),
            DB::selectOne("SELECT md5(string_agg(CONCAT_WS(',', id, is_active, ends_at, updated_at, starts_at <= ?, ends_at <= ?), ';' ORDER BY id)) AS offers FROM offers", [now(), now()]),
            DB::selectOne("SELECT (SELECT md5(string_agg(CONCAT_WS(',', id, status, updated_at), ';' ORDER BY id)) FROM supply_orders) AS supply, (SELECT CONCAT(COUNT(*), MAX(updated_at)) FROM supplier_prices) AS prices, (SELECT CONCAT(COUNT(*), MAX(updated_at)) FROM suppliers) AS suppliers"),
        ]));
    }

    private function today(): CarbonImmutable
    {
        return CarbonImmutable::now(config('store.timezone'))->startOfDay();
    }

    /** @return array<string, array{sales:float, orders:int}> مبيعات كل يوم (بتوقيت المتجر) */
    private function salesByDay(CarbonImmutable $from): array
    {
        return Order::where('order_status', '<>', 'cancelled')->where('created_at', '>=', $from->utc())
            ->selectRaw("((created_at AT TIME ZONE 'UTC') AT TIME ZONE ?)::date AS day, SUM(total_price - COALESCE(delivery_fee, 0)) AS sales, COUNT(*) AS orders", [config('store.timezone')])
            ->groupBy('day')->toBase()->get()
            ->mapWithKeys(fn ($r) => [$r->day => ['sales' => (float) $r->sales, 'orders' => (int) $r->orders]])->all();
    }

    private function stages(CarbonImmutable $today): array
    {
        $open = Order::whereNotIn('order_status', ['delivered', 'cancelled'])
            ->groupBy('order_status')->selectRaw('order_status, COUNT(*) AS n')->pluck('n', 'order_status');
        $delivered = OrderStatusEvent::where('status', 'delivered')->where('created_at', '>=', $today->utc())->distinct()->count('order_id');

        return collect(AdminOrders::STATUSES)->except('cancelled')->map(fn ($label, $status) => [
            'status' => $status,
            'label'  => $label[1],
            'count'  => $status === 'delivered' ? $delivered : (int) ($open[$status] ?? 0),
        ])->values()->all();
    }

    private function bars(Collection $points): array
    {
        $top = max(1, $points->max(fn ($p) => $p[1]));

        return $points->map(fn ($p) => ['label' => $p[0], 'value' => $p[1], 'part' => round($p[1] / $top, 3)])->all();
    }

    private function bestSellers(CarbonImmutable $from): array
    {
        $rows = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('product_variants', 'product_variants.id', '=', 'order_items.product_variant_id')
            ->join('products', 'products.id', '=', 'product_variants.product_id')
            ->where('orders.order_status', '<>', 'cancelled')->where('orders.created_at', '>=', $from->utc())
            ->groupBy('products.id', 'products.name_ar', 'products.image_url')
            ->select(['products.name_ar', 'products.image_url', DB::raw('SUM(order_items.quantity) AS sold')])
            ->orderByDesc('sold')->orderBy('products.id')->limit(5)->toBase()->get();
        $top = max(1, (int) $rows->max('sold'));

        return $rows->map(fn ($r) => [
            'name' => $r->name_ar, 'image' => $r->image_url ? asset($r->image_url) : null,
            'sold' => (int) $r->sold, 'width' => round($r->sold / $top * 100),
        ])->all();
    }
}
