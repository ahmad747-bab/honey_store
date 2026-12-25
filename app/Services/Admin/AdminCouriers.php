<?php

namespace App\Services\Admin;

use App\Models\CourierSettlement;
use App\Models\CustomerTier;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Services\MobileApp\AppCourier;
use App\Services\Notify\PageNotices;
use App\Support\Arabic;
use App\Support\PublicLink;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * المندوبون: شو مع كل واحد، الكاش اللي بإيده، توزيع الطلبات حسب المنطقة، وحساباتهم.
 * الكاش = دفعات "عند الاستلام" التي استلمها المندوب ولم يسلّمها للمتجر بعد.
 */
class AdminCouriers
{
    private const READY = ['confirmed', 'preparing'];

    /** مندوب يشتغل من رابطه فقط، بلا دخول للتطبيق: users.email مطلوب بالجدول فيأخذ عنواناً داخلياً */
    private const NO_LOGIN = '@link.local';

    public function __construct(private readonly AdminOrders $orders, private readonly AppCourier $app, private readonly PageNotices $notices)
    {
    }

    // ===== القراءة =====

    /** @return Collection<int, array> */
    public function list(): Collection
    {
        $open = $this->perCourier(fn ($q) => $q->whereNotIn('orders.order_status', ['delivered', 'cancelled']));
        $out = $this->perCourier(fn ($q) => $q->where('orders.order_status', 'out_for_delivery'));
        $done = $this->perCourier(fn ($q) => $q->where('orders.order_status', 'delivered')->where('deliveries.delivered_at', '>=', now()->subDays(30)));
        $cash = $this->cash()->groupBy('collected_by')->selectRaw('collected_by, SUM(amount) AS n')->pluck('n', 'collected_by');

        return User::where('role', 'courier')->orderByDesc('is_active')->orderBy('id')->get()->map(fn (User $u) => [
            'id' => $u->id, 'name' => $u->full_name, 'phone' => (string) $u->phone, 'email' => $u->email, 'active' => (bool) $u->is_active,
            'open' => (int) ($open[$u->id] ?? 0), 'out' => (int) ($out[$u->id] ?? 0), 'done' => (int) ($done[$u->id] ?? 0), 'cash' => (float) ($cash[$u->id] ?? 0),
        ]);
    }

    public function find(int $id): ?array
    {
        $row = $this->list()->firstWhere('id', $id);
        if (! $row) {
            return null;
        }
        $first = User::find($id);

        return $row + [
            'firstName' => $first->first_name,
            'lastName'  => $first->last_name,
            'whatsapp'  => Arabic::whatsapp($row['phone'], "مرحبا {$first->first_name}، معك متجر عسل إسراء الملكي"),
            'login'     => ! str_ends_with($row['email'], self::NO_LOGIN),
            'link'      => [
                'url' => PublicLink::to('courier.page', $first->courier_token), 'view' => route('courier.page', $first->courier_token),
                'whatsapp' => PublicLink::whatsapp($row['phone'], self::invite($first)), 'reachable' => Arabic::whatsapp($row['phone'], '') !== null, 'online' => PublicLink::online(),
                'notified' => $this->notices->reaches(PageNotices::COURIER, $id),
            ],
            'orders'    => Order::with('user', 'address', 'payment', 'delivery')->whereNotIn('order_status', ['delivered', 'cancelled'])->whereHas('delivery', fn ($q) => $q->where('courier_id', $id))
                ->orderByRaw("CASE order_status WHEN 'out_for_delivery' THEN 0 WHEN 'preparing' THEN 1 ELSE 2 END")->orderBy('id')->get()
                ->map(fn (Order $o) => $this->line($o) + ['label' => AdminOrders::STATUSES[$o->order_status][0], 'map' => $o->order_status === 'out_for_delivery' && $this->app->tracking($o->delivery)['active'] ? route('track.page', $o->delivery->track_token) : null])->all(),
            'cashOrders' => $this->cash()->where('collected_by', $id)->orderBy('order_id')->get()->map(fn (Payment $p) => ['id' => $p->order_id, 'amount' => (float) $p->amount])->all(),
            'handed'    => CourierSettlement::where('courier_id', $id)->latest('id')->limit(5)->get()
                ->map(fn (CourierSettlement $s) => ['amount' => $s->amount, 'orders' => $s->orders_count, 'when' => Arabic::time($s->created_at)])->all(),
        ];
    }

    /** رسالة تعطي المندوب رابطه الثابت */
    public static function invite(User $courier, string $about = ''): string
    {
        return "مرحبا {$courier->first_name}، معك متجر عسل إسراء الملكي.\n"
            . ($about !== '' ? $about . "\nافتح صفحتك، وأول ما تتوجه لعند الزبون اكبس «بلّشت التوصيل»:\n" : "هي صفحتك للتوصيل، بتلاقي فيها كل طلباتك. احفظها عندك، الرابط ما بيتغيّر:\n")
            . PublicLink::to('courier.page', $courier->courier_token)
            . ($about === '' ? "\nأول ما تفتحها اكبس «فعّل التنبيهات»، وبيرن جوالك لحاله مع كل طلب." : '') . PublicLink::visitNote();
    }

    /** الكاش الذي قبضه من الزبائن ولم يسلّمه للمتجر بعد */
    public function cashWith(int $id): float
    {
        return (float) $this->cash()->where('collected_by', $id)->sum('amount');
    }

    /** المندوبون العاملون لقوائم الاختيار، الأقل حملاً أولاً */
    public function available(): array
    {
        return $this->orders->couriers();
    }

    public function waitingCount(): int
    {
        return $this->unassigned()->count();
    }

    /**
     * طلبات مؤكدة بلا مندوب، مجمّعة حسب المنطقة. المندوب المقترح: من معه طلبات بنفس المنطقة، وإلا الأقل حملاً.
     *
     * @return list<array{name:string, orders:list<array>, total:float, suggest:?int, near:bool}>
     */
    public function areas(): array
    {
        $couriers = $this->available();
        $busy = Order::with('address', 'delivery')->whereNotIn('order_status', ['delivered', 'cancelled'])->whereHas('delivery', fn ($q) => $q->whereIn('courier_id', array_column($couriers, 'id')))->get()
            ->groupBy(fn (Order $o) => $this->areaKey($o))->map(fn (Collection $orders) => $orders->countBy(fn (Order $o) => $o->delivery->courier_id)->sortDesc()->keys()->first());

        return $this->unassigned()->with('user', 'address', 'payment')->orderBy('id')->get()->groupBy(fn (Order $o) => $this->areaKey($o))
            ->map(fn (Collection $orders, string $key) => [
                'name' => $this->areaName($orders->first()), 'orders' => $orders->map(fn (Order $o) => $this->line($o) + ['label' => AdminOrders::STATUSES[$o->order_status][0]])->all(),
                'total' => (float) $orders->sum('total_price'), 'suggest' => $busy[$key] ?? $couriers[0]['id'] ?? null, 'near' => isset($busy[$key]),
            ])->sortByDesc(fn ($area) => count($area['orders']))->values()->all();
    }

    // ===== التنفيذ =====

    /** @param list<int> $ids */
    public function give(array $ids, int $courierId, User $admin): string
    {
        $done = [];
        $skipped = [];
        foreach (array_unique($ids) as $id) {
            try {
                $this->orders->assign($id, $courierId, $admin);
                $done[] = $id;
            } catch (ValidationException $e) {
                $skipped[] = $e->validator->errors()->first();
            }
        }
        $done || $this->refuse($skipped[0] ?? 'اختار طلب واحد على الأقل.');
        $name = User::find($courierId)->full_name;

        return (count($done) === 1 ? "الطلب #{$done[0]} صار مع {$name}." : Arabic::count(count($done), 'طلب', 'طلبين', 'طلبات') . " صاروا مع {$name}.") . ($skipped ? ' ' . implode(' ', $skipped) : '');
    }

    /** استلام كل الكاش الذي مع المندوب. $seen = المبلغ الذي رآه الأدمن، فلا يُسجَّل غيره */
    public function settle(int $id, float $seen, User $admin): string
    {
        return DB::transaction(function () use ($id, $seen, $admin) {
            $courier = $this->courier($id);
            $payments = $this->cash()->where('collected_by', $id)->lockForUpdate()->get();
            $sum = round((float) $payments->sum('amount'), 2);
            if ($payments->isEmpty()) {
                $this->refuse("ما في كاش مع {$courier->full_name}.");
            }
            if (abs($sum - $seen) > 0.009) {
                $this->refuse('المبلغ تغيّر قبل لحظة، صار ' . number_format($sum) . ' ليرة. تأكد منه وسجّله من جديد.');
            }
            $record = CourierSettlement::create(['courier_id' => $id, 'received_by' => $admin->id, 'amount' => $sum, 'orders_count' => $payments->count()]);
            Payment::whereKey($payments->pluck('id'))->update(['settlement_id' => $record->id]);

            return 'استلمت ' . number_format($sum) . " ليرة من {$courier->full_name}.";
        });
    }

    /** بلا إيميل = يشتغل من رابطه الخاص فقط. @param array{name:string, phone:?string, email:?string, password:?string} $data */
    public function create(array $data): User
    {
        $email = $this->freeEmail($data['email'] ?? null) ?? 'courier-' . Str::lower(Str::random(12)) . self::NO_LOGIN;

        return User::create($this->names($data['name']) + [
            'tier_id' => CustomerTier::orderBy('id')->value('id'), 'email' => $email, 'phone' => $data['phone'] ?? null,
            'password' => ($data['password'] ?? null) ?: Str::random(32), 'role' => 'courier', 'is_active' => true,
        ]);
    }

    /** email فقط لمن ليس له دخول للتطبيق بعد. @param array{name:string, phone:?string, email:?string, password:?string, active:bool} $data */
    public function update(int $id, array $data): string
    {
        $courier = $this->courier($id);
        if (! $data['active'] && $courier->is_active) {
            $row = $this->list()->firstWhere('id', $id);
            if ($row['open'] || $row['cash'] > 0) {
                $this->refuse($row['open'] ? "مع {$courier->full_name} طلبات لسا. انقلها لمندوب تاني أول." : "مع {$courier->full_name} كاش لسا. استلمه أول.");
            }
        }
        $email = str_ends_with($courier->email, self::NO_LOGIN) ? $this->freeEmail($data['email'] ?? null) : null;
        $courier->update($this->names($data['name']) + ['phone' => $data['phone'] ?? null, 'is_active' => $data['active']]
            + ($data['password'] ? ['password' => $data['password']] : []) + ($email ? ['email' => $email] : []));
        if (! $data['active']) {
            $courier->tokens()->delete();   // يخرج من التطبيق فوراً
        }

        return "انحفظت معلومات {$courier->full_name}.";
    }

    // ===== الداخل =====

    private function line(Order $o): array
    {
        return ['id' => $o->id, 'name' => $o->user?->full_name ?: 'زبون محذوف', 'area' => $this->areaName($o), 'street' => (string) $o->address?->street_address, 'total' => (float) $o->total_price,
            'cash' => $o->payment_method === 'cash_on_delivery', 'status' => $o->order_status];
    }

    private function areaName(Order $o): string
    {
        $city = config("store.cities.{$o->address?->city_code}.ar") ?? $o->address?->city;

        return implode('، ', array_filter([$city, $o->address?->area])) ?: 'بلا عنوان';
    }

    /** "الميدان" و"حي ميدان" منطقة واحدة */
    private function areaKey(Order $o): string
    {
        $plain = fn (?string $text) => preg_replace('/^(حي |منطقة |شارع )?(ال)?/u', '', strtr(trim((string) $text), ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ة' => 'ه', 'ى' => 'ي']));

        return ($o->address?->city_code ?: $plain($o->address?->city)) . '|' . $plain($o->address?->area);
    }

    private function unassigned(): Builder
    {
        return Order::whereIn('order_status', self::READY)->whereHas('delivery', fn ($q) => $q->whereNull('courier_id'));
    }

    private function cash(): Builder
    {
        return Payment::where('payment_method', 'cash_on_delivery')->where('status', 'paid')->whereNull('settlement_id')->whereHas('collector', fn ($q) => $q->where('role', 'courier'));
    }

    private function perCourier(\Closure $where): Collection
    {
        return Delivery::join('orders', 'orders.id', '=', 'deliveries.order_id')->whereNotNull('courier_id')->tap($where)->groupBy('courier_id')->selectRaw('courier_id, COUNT(*) AS n')->pluck('n', 'courier_id');
    }

    private function freeEmail(?string $email): ?string
    {
        $email = mb_strtolower(trim((string) $email));
        if ($email !== '' && User::whereRaw('lower(email) = ?', [$email])->exists()) {
            $this->refuse('هالإيميل مستعمل من قبل.');
        }

        return $email ?: null;
    }

    private function names(string $name): array
    {
        [$first, $last] = array_pad(preg_split('/\s+/u', trim($name), 2), 2, '');

        return ['first_name' => $first, 'last_name' => $last];
    }

    private function courier(int $id): User
    {
        return User::where('role', 'courier')->find($id) ?? $this->refuse('هالمندوب مو موجود.');
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['courier' => $message]);
    }
}
