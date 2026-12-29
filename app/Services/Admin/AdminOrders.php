<?php

namespace App\Services\Admin;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusEvent;
use App\Models\User;
use App\Services\Delivery\CourierPortal;
use App\Services\Delivery\FailedDelivery;
use App\Services\MobileApp\AppCourier;
use App\Services\Notify\PageNotices;
use App\Services\Store\Contracts\OrderService;
use App\Services\Store\ShamCash;
use App\Support\Arabic;
use App\Support\PublicLink;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * طلبات المتجر من جهة الأدمن: القائمة والبحث، تفاصيل الطلب، نقله للخطوة التالية، والعمل الجماعي.
 * الطلب يمشي خطوة خطوة (NEXT)، وتغيير الحالة نفسه (المخزون، التتبع، الإشعار) في OrderService.
 * كل عملية تتحقق من الحالة التي كان يراها الأدمن: لو تغيّر الطلب قبلها بلحظة تُرفض برسالة واضحة.
 */
class AdminOrders
{
    /** أسماء الحالات من جهة المتجر: [حالة طلب واحد، اسم المرحلة للجمع] */
    public const STATUSES = [
        'pending'          => ['جديد', 'جديدة'],
        'preparing'        => ['قيد التجهيز', 'عم تتجهّز'],
        'out_for_delivery' => ['مع المندوب', 'عالطريق'],
        'delivered'        => ['تم التوصيل', 'وصلت اليوم'],
        'cancelled'        => ['ملغى', 'ملغاة'],
    ];

    public const NEXT = ['pending' => 'preparing', 'preparing' => 'out_for_delivery', 'out_for_delivery' => 'delivered'];

    /** العمل الجماعي: الإجراء ← الحالة التي ينطبق عليها */
    public const BULK = ['prepare' => 'pending', 'handover' => 'preparing'];

    public const CANCEL_REASONS = ['الزبون ما عم يرد', 'الزبون غيّر رأيه', 'المنتج مو متوفر', 'العنوان غلط أو خارج التوصيل', 'طلب مكرر أو تجربة'];

    private const RELATIONS = ['user.businessProfile', 'address', 'payment', 'delivery.courier', 'events'];

    public function __construct(private readonly OrderService $orders, private readonly AppCourier $couriers, private readonly PageNotices $notices, private readonly ShamCash $shamCash)
    {
    }

    // ===== القراءة =====

    /** @param string $filter all أو حالة أو late (متأخرة) أو unpaid (دفعات شام كاش ناطرة) أو failed (المندوب ما قدر يسلّمها) أو refund (ملغاة ولازم ترجع مصاريها) */
    public function page(string $filter = 'all', string $search = '', int $perPage = 20): LengthAwarePaginator
    {
        $query = Order::with(self::RELATIONS);
        match (true) {
            isset(self::STATUSES[$filter]) => $query->where('order_status', $filter),
            $filter === 'late'             => $this->late($query),
            $filter === 'unpaid'           => $this->unpaid($query),
            $filter === 'failed'           => $this->failed($query),
            $filter === 'refund'           => $this->owed($query),
            default                        => null,
        };

        return $this->search($query, $search)->orderByDesc('created_at')->orderByDesc('id')
            ->paginate($perPage)->withQueryString()->through(fn (Order $order) => $this->row($order));
    }

    /** @return array<string, int> عدد الطلبات لكل تصنيف في القائمة */
    public function counts(): array
    {
        $by = Order::groupBy('order_status')->selectRaw('order_status, COUNT(*) AS n')->pluck('n', 'order_status');

        return ['all' => (int) $by->sum()]
            + collect(self::STATUSES)->map(fn ($label, $status) => (int) ($by[$status] ?? 0))->all()
            + ['late' => $this->late(Order::query())->count(), 'unpaid' => $this->unpaid(Order::query())->count(), 'failed' => $this->failed(Order::query())->count(), 'refund' => $this->owed(Order::query())->count()];
    }

    /** آخر الطلبات للصفحة الرئيسية */
    public function latest(int $limit): array
    {
        return Order::with(self::RELATIONS)->orderByDesc('created_at')->orderByDesc('id')->limit($limit)->get()
            ->map(fn (Order $order) => $this->row($order))->all();
    }

    /** معاينة "بلّش تجهيز الكل": الجاهز للتجهيز، وما يُترك جانباً لأن دفعته لم تصل */
    public function waiting(): array
    {
        [$aside, $ready] = Order::with(self::RELATIONS)->where('order_status', 'pending')->orderBy('id')->get()
            ->map(fn (Order $order) => $this->row($order))
            ->partition(fn (array $row) => $row['payment'] === 'waiting');

        return ['ready' => $ready->values()->all(), 'aside' => $aside->values()->all(), 'total' => $ready->sum('total')];
    }

    /** @return list<array{id:int, name:string, open:int}> المندوبون وعدد طلباتهم المفتوحة، الأقل حملاً أولاً */
    public function couriers(): array
    {
        return User::where('role', 'courier')->where('is_active', true)
            ->selectSub(DB::table('deliveries')->join('orders', 'orders.id', '=', 'deliveries.order_id')->whereColumn('deliveries.courier_id', 'users.id')
                ->whereNotIn('orders.order_status', ['delivered', 'cancelled'])->selectRaw('COUNT(*)'), 'open_orders')
            ->addSelect(['id', 'first_name', 'last_name'])->orderBy('open_orders')->orderBy('id')->get()
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->full_name, 'open' => (int) $u->open_orders])->all();
    }

    public function find(int $id): ?array
    {
        $order = Order::with([...self::RELATIONS, 'items.variant.product'])->find($id);
        if (! $order) {
            return null;
        }
        $user = $order->user;
        $address = $order->address;
        $phone = (string) $user?->phone;
        $flow = array_keys(array_diff_key(self::STATUSES, ['cancelled' => 0]));
        $at = array_search($order->order_status, $flow, true);
        $times = $order->events->mapWithKeys(fn (OrderStatusEvent $e) => [$e->status => Arabic::time($e->created_at)]);

        return $this->row($order) + [
            'next'     => self::NEXT[$order->order_status] ?? null,
            'open'     => isset(self::NEXT[$order->order_status]),
            'steps'    => array_map(fn ($status, $i) => [
                'label' => ['جديد', 'التجهيز', 'عالطريق', 'وصل'][$i],
                'done'  => $at !== false && $i <= $at,
                'time'  => $at !== false && $i <= $at ? ($times[$status] ?? null) : null,
            ], $flow, array_keys($flow)),
            'phone'    => $phone,
            'whatsapp' => Arabic::whatsapp($phone, "مرحبا {$user?->first_name}، معك متجر عسل إسراء الملكي بخصوص طلبك #{$order->id}"),

            'nth'      => $user ? Order::where('user_id', $user->id)->where('id', '<=', $order->id)->count() : 1,
            'address'  => implode('، ', array_filter([$address?->city, $address?->area, $address?->street_address])),
            'details'  => $address?->details,
            'recipient' => $address && ($address->recipient_name || $address->recipient_phone) ? trim($address->recipientName($user) . ' ' . $address->recipientPhone($user)) : null,
            'map'      => $address?->latitude !== null && $address?->longitude !== null
                ? "https://www.google.com/maps/search/?api=1&query={$address->latitude},{$address->longitude}" : null,
            'notes'    => $order->order_status === 'cancelled' ? null : $order->delivery?->delivery_notes,
            'method'   => config("store.payment_methods.{$order->payment_method}.ar", $order->payment_method),
            'transfer' => $this->transfer($order),
            'courierId' => $order->delivery?->courier_id,
            'road'      => $this->road($order),
            'discount' => (float) $order->discount_amount,
            'deliveryFee' => $order->delivery_fee,   // داخلة في الإجمالي. null: طلب بلا رسوم محددة
            'lines'    => $order->items->map(fn (OrderItem $item) => [
                'name'  => $item->name_ar ?? 'منتج محذوف',
                'size'  => (string) $item->size_ar,
                'qty'   => (int) $item->quantity,
                'sum'   => (float) $item->subtotal,
                'image' => ($image = $item->variant?->image_url ?: $item->variant?->product?->image_url) ? asset($image) : null,
            ])->all(),
            'events'   => $order->events->map(fn (OrderStatusEvent $e) => [
                'label' => ['pending' => 'وصل الطلب', 'failed' => 'ما قدر يسلّمه'][$e->status] ?? (self::STATUSES[$e->status][0] ?? 'تأكّد'),   // confirmed بسجل الطلبات القديمة
                'by'    => match (true) {
                    $e->status === 'pending' || $e->note === 'customer' => 'الزبون',
                    str_starts_with((string) $e->note, 'courier')       => 'المندوب',
                    str_starts_with((string) $e->note, ShamCash::EXPIRED) => 'لحاله',
                    default                                             => 'المتجر',
                },
                'reason' => preg_match('/^(?:store|courier|auto): (.+)$/su', (string) $e->note, $why) ? $why[1] : null,
                'time'   => Arabic::time($e->created_at),
            ])->all(),
        ];
    }

    /**
     * التوصيل برابطين: رابط المندوب الثابت، ورابط الزبون لتتبّع هذا الطلب.
     *
     * @return ?array{name:string, at:string, now:string, courier:string, track:string, view:string, copy:string, online:bool, told:array{0:bool, 1:bool}}
     */
    private function road(Order $order): ?array
    {
        $courier = $order->delivery?->courier;
        if (! $courier || ! isset(self::NEXT[$order->order_status])) {
            return null;
        }
        $delivery = $order->delivery;
        $out = $order->order_status === 'out_for_delivery';
        $tracking = $this->couriers->tracking($delivery);
        $at = match (true) {
            ! $out                                    => 'store',
            FailedDelivery::of($delivery, $order) !== null => 'failed',
            $delivery->delivery_status === 'arrived'  => 'arrived',
            $tracking['active']                       => 'coming',
            default                                   => 'waiting',
        };
        $due = CourierPortal::due($order);
        $area = implode('، ', array_filter([$order->address?->city, $order->address?->area]));
        $about = "الطلب رقم {$order->id} صار معك: {$order->user?->full_name}، {$area}. " . ($due > 0 ? 'تستلم منه ' . number_format($due) . ' ليرة كاش.' : 'ما بتاخد منه كاش.');
        $track = PublicLink::to('track.page', $delivery->track_token);

        return [
            'name'    => $courier->full_name,
            'at'      => $at,
            'now'     => ['store' => 'الطلب لسا بالمتجر.', 'waiting' => 'الطلب معه، ولسا ما بلّش يتوجه لعند الزبون.', 'coming' => 'عم يتوجه لعند الزبون من ' . Arabic::time(Carbon::parse($tracking['startedAt'] ?? 'now')) . '.', 'arrived' => 'وصل لعند الزبون.', 'failed' => 'ما قدر يسلّمه، والطلب لسا معه.'][$at],
            'courier' => PublicLink::whatsapp($courier->phone, AdminCouriers::invite($courier, $about)),
            'track'   => PublicLink::whatsapp($order->user?->phone, "مرحبا {$order->user?->first_name}، طلبك رقم {$order->id} من عسل إسراء الملكي " . ($out ? "طلع مع المندوب {$courier->first_name}.\nتابعه عالخريطة من هون، بلا تسجيل:" : "عم يتجهّز.\nتابعه من هون بلا تسجيل، وبس يطلع المندوب بتشوفه عالخريطة:")
                . "\n{$track}" . PublicLink::visitNote()),
            'view'    => route('track.page', $delivery->track_token),
            'copy'    => $track,
            'online'  => PublicLink::online(),
            'told'    => [$this->notices->reaches(PageNotices::COURIER, $courier->id), $this->notices->reachesCustomer($order->user_id, $order->id)],
        ];
    }

    /** فاتورة للطباعة: الطلب كما هو، مع رابط تتبّعه للباركود */
    public function invoice(int $id): ?array
    {
        $file = $this->find($id);
        $order = $file ? Order::with('user.businessProfile', 'delivery', 'payment')->find($id) : null;
        if (! $order) {
            return null;
        }
        $profile = $order->user?->businessProfile;

        return $file + [
            'date'     => $order->created_at->copy()->timezone(config('store.timezone'))->format('Y/m/d'),
            'business' => $profile?->isApproved() ? $profile->business_name : null,
            'due'      => $order->order_status === 'cancelled' ? 0.0 : CourierPortal::due($order),
            'before'   => (float) $order->items()->sum('subtotal'),
            'track'    => $order->delivery ? PublicLink::to('track.page', $order->delivery->track_token) : null,
        ];
    }

    /** ما أرسله الزبون عن تحويل شام كاش، ليقارنه الأدمن بحسابه قبل التأكيد */
    private function transfer(Order $order): ?array
    {
        $payment = $order->payment;
        if ($order->payment_method !== ShamCash::METHOD || ! $payment || ($payment->sent_at === null && $payment->not_found_at === null)) {
            return null;
        }

        return [
            'state'   => $this->shamCash->state($payment),
            'number'  => $payment->transaction_ref,
            'same'    => $this->shamCash->sameNumber($payment)->map(fn (Order $other) => [
                'id'   => $other->id,
                'name' => $other->user?->full_name ?: 'زبون محذوف',
                'state' => ['paid' => 'مدفوع', 'refunded' => 'رجعت مصاريه'][$other->payment->status] ?? 'ما تأكد بعد',
            ])->all(),
            'when'    => $payment->sent_at ? Arabic::time($payment->sent_at) : null,
            'receipt' => $payment->receipt_path ? ['url' => route('admin.orders.receipt', $order->id), 'image' => $this->shamCash->receiptIsImage($payment)] : null,
        ];
    }

    /** سطر الطلب كما يظهر في القوائم */
    private function row(Order $order): array
    {
        $since = $order->events->where('status', $order->order_status)->last()?->created_at ?? $order->created_at;
        $lateAfter = config("store.late_after_hours.{$order->order_status}");
        $profile = $order->user?->businessProfile;
        $failed = FailedDelivery::of($order->delivery, $order);

        return [
            'id'      => $order->id,
            'name'    => $order->user?->full_name ?: 'زبون محذوف',
            'type'    => $profile?->isApproved() ? $profile->typeLabel() : null,
            'city'    => $order->address?->city ?: '—',
            'when'    => Arabic::ago($order->created_at),
            'pieces'  => (int) $order->total_items,
            'total'   => (float) $order->total_price,
            'status'  => $order->order_status,
            'label'   => self::STATUSES[$order->order_status][0] ?? $order->order_status,
            'late'    => $lateAfter !== null && $since?->lt(now()->subHours($lateAfter)),
            // cash = عند الاستلام، waiting = تحويل لم يصل بعد
            'payment' => match (true) {
                in_array($order->payment?->status, ['paid', 'refunded', 'failed'], true) => $order->payment->status,
                $order->payment_method === 'cash_on_delivery'                            => 'cash',
                default                                                                  => 'waiting',
            },
            'sent'    => $order->payment?->status === 'pending' && $order->payment->sent_at !== null,   // الزبون حوّل وناطر التأكيد
            // طلب ملغى: owed = مصاريه عنا ولازم ترجع للزبون، check = قال إنه حوّل ولازم نفتّش حسابنا
            'refund'  => in_array($refund = $this->shamCash->refund($order), [ShamCash::OWED, ShamCash::CHECK], true) ? $refund : null,
            'courier' => $order->delivery?->courier?->full_name,
            'arrived' => $order->order_status === 'out_for_delivery' && $order->delivery?->delivery_status === 'arrived',
            'failed'  => $failed ? ['reason' => $failed['ar'], 'note' => $failed['note'], 'time' => Arabic::time($failed['at'])] : null,   // المندوب ما قدر يسلّمه
        ];
    }

    private function search(Builder $query, string $search): Builder
    {
        $search = trim(Arabic::digits($search), " #\t");
        if ($search === '') {
            return $query;
        }
        $like = '%' . addcslashes($search, '%_\\') . '%';

        return $query->where(fn (Builder $q) => $q
            ->when(ctype_digit($search) && strlen($search) < 10, fn ($q) => $q->orWhere('orders.id', (int) $search))
            ->orWhereHas('user', fn ($u) => $u->whereRaw("(first_name || ' ' || last_name) ILIKE ?", [$like])
                ->when(ctype_digit($search) && strlen($search) >= 4, fn ($u) => $u->orWhere('phone', 'like', $like))));
    }

    /** بقي في مرحلته أكثر من المهلة (store.late_after_hours) */
    private function late(Builder $query): Builder
    {
        return $query->where(function (Builder $q) {
            foreach (config('store.late_after_hours') as $status => $hours) {
                $q->orWhere(fn (Builder $q) => $q->where('order_status', $status)->whereRaw(
                    'COALESCE((SELECT MAX(e.created_at) FROM order_status_events e WHERE e.order_id = orders.id AND e.status = orders.order_status), orders.created_at) < ?',
                    [now()->subHours($hours)],
                ));
            }
        });
    }

    private function unpaid(Builder $query): Builder
    {
        return $query->where('order_status', '<>', 'cancelled')->where('payment_method', '<>', 'cash_on_delivery')
            ->whereHas('payment', fn ($q) => $q->where('status', 'pending'));
    }

    /** ملغاة ومصاريها عنا، أو قال الزبون إنه حوّل ولسا ما فتّشنا (ShamCash::refund) */
    private function owed(Builder $query): Builder
    {
        return $query->where('order_status', 'cancelled')->where('payment_method', ShamCash::METHOD)
            ->whereHas('payment', fn ($q) => $q->where(fn ($q) => $q->where('status', 'paid')->orWhere(fn ($q) => $q->where('status', 'pending')->whereNotNull('sent_at'))));
    }

    private function failed(Builder $query): Builder
    {
        return $query->where('order_status', 'out_for_delivery')->whereHas('delivery', fn ($q) => $q->where('delivery_status', 'failed')->whereNotNull('failed_reason'));
    }

    // ===== التغيير =====

    /**
     * نقل الطلب للخطوة التالية. $paid: وصلت دفعته. $unpaid: يطلع مع المندوب ولو ما تأكدت دفعته (اختارها الأدمن بإيده).
     *
     * @return string رسالة النجاح
     */
    public function advance(int $id, string $from, User $admin, ?int $courierId = null, bool $paid = false, bool $unpaid = false): string
    {
        return $this->locked($id, $from, function (Order $order) use ($admin, $courierId, $paid, $unpaid) {
            $next = self::NEXT[$order->order_status] ?? $this->refuse("الطلب #{$order->id} خالص، ما في خطوة بعدها.");

            if ($next === 'out_for_delivery' && ($courierId ?? $order->delivery?->courier_id) === null) {
                $this->refuse('اختار المندوب أول.');
            }
            if ($next === 'out_for_delivery' && ! $paid && ! $unpaid && ShamCash::waits($order)) {
                $this->refuse("دفعة الطلب #{$order->id} ما تأكدت لسا. أكّد وصولها، أو سلّمه والدفعة بعدين.");
            }
            if ($courierId !== null && $courierId !== $order->delivery?->courier_id) {
                $this->give($order, $courierId, $admin);
            }
            if ($paid) {
                $this->receive($order, $admin);
            }
            $this->orders->setStatus($order->id, $next);

            return match ($next) {
                'preparing'        => "الطلب #{$order->id} صار قيد التجهيز.",
                'out_for_delivery' => "الطلب #{$order->id} طلع مع " . $order->delivery()->with('courier')->first()?->courier?->full_name . '.',
                'delivered'        => "تسلّم الطلب #{$order->id}.",
            };
        });
    }

    /** تعيين مندوب أو تبديله، بدون تغيير مرحلة الطلب */
    public function assign(int $id, int $courierId, User $admin): string
    {
        return $this->locked($id, null, function (Order $order) use ($courierId, $admin) {
            if (! in_array($order->order_status, ['preparing', 'out_for_delivery'], true)) {
                $this->refuse("الطلب #{$order->id} حالته «" . self::STATUSES[$order->order_status][0] . '»، ما بيتعيّنله مندوب هلأ.');
            }

            $again = $order->delivery?->courier_id === $courierId && FailedDelivery::of($order->delivery, $order);
            $courier = $this->give($order, $courierId, $admin);

            return $again ? "خبّرنا {$courier->full_name} يجرّب الطلب #{$order->id} مرة تانية." : "الطلب #{$order->id} صار مع {$courier->full_name}.";
        });
    }

    /** تأكيد وصول دفعة (شام كاش). الدفع عند الاستلام يتأكد وحده عند التسليم */
    public function confirmPayment(int $id, User $admin): string
    {
        return $this->locked($id, null, function (Order $order) use ($admin) {
            $this->receive($order, $admin);
            $this->shamCash->tellCustomer($order->id, 'paid');

            return "تسجّلت دفعة الطلب #{$order->id}.";
        });
    }

    /** الأدمن فتّش بحسابه وما لقى التحويل: الزبون يصله خبر ليتأكد ويبعته من جديد. إذا الطلب ملغى ما بقى شي يرجعله */
    public function paymentNotFound(int $id): string
    {
        return $this->locked($id, null, function (Order $order) {
            $over = $order->order_status === 'cancelled';
            $updated = $order->payment()->where('status', 'pending')->whereNotNull('sent_at')
                ->update(['not_found_at' => now()] + ($over ? ['status' => 'failed'] : ['sent_at' => null]));
            if (! $updated) {
                $this->refuse("ما في تحويل ناطر جواب للطلب #{$order->id}.");
            }
            $this->shamCash->tellCustomer($order->id, $over ? 'nothing' : 'unpaid');

            return $over ? "تسجّل إنه ما وصل تحويل للطلب #{$order->id}، وما في شي ترجّعه. خبّرنا الزبون."
                : "خبّرنا الزبون إنه تحويل الطلب #{$order->id} ما وصل، ليتأكد ويبعته من جديد.";
        });
    }

    /** إلغاء مع سبب: الكميات ترجع للمخزون. إذا كان مدفوعاً يبقى مبلغه بقائمة «لازم ترجع» لحتى يقول الأدمن إنه رجّعه (refund) */
    public function cancel(int $id, string $from, string $reason): string
    {
        return $this->locked($id, $from, function (Order $order) use ($reason) {
            if (! isset(self::NEXT[$order->order_status])) {
                $this->refuse("الطلب #{$order->id} خالص، ما بينلغى.");
            }
            $this->orders->setStatus($order->id, 'cancelled', 'store: ' . $reason);
            $amount = number_format((float) $order->total_price);

            return "انلغى الطلب #{$order->id} ورجعت الكمية للمخزون." . match ($this->shamCash->refund($order->fresh('payment'))) {
                ShamCash::OWED  => " باقي ترجّع {$amount} ليرة للزبون.",
                ShamCash::CHECK => ' الزبون قال إنه حوّل، شيّك حسابك إذا وصل المبلغ لترجّعه.',
                default         => '',
            };
        });
    }

    /** الأدمن رجّع للزبون مصاري طلب ملغى (ولو ما كان أكّد وصولها قبل الإلغاء) */
    public function refund(int $id, User $admin): string
    {
        return $this->locked($id, null, function (Order $order) use ($admin) {
            if (! in_array($this->shamCash->refund($order), [ShamCash::OWED, ShamCash::CHECK], true)) {
                $this->refuse("ما في مبلغ لازم يرجع للطلب #{$order->id}.");
            }
            $payment = $order->payment;
            $payment->update(['status' => 'refunded', 'refunded_at' => now(), 'paid_at' => $payment->paid_at ?? now(), 'collected_by' => $payment->collected_by ?? $admin->id]);
            $this->shamCash->tellCustomer($order->id, 'refunded');

            return 'تسجّل إنك رجّعت ' . number_format((float) $payment->amount) . " ليرة، وخبّرنا صاحب الطلب #{$order->id}.";
        });
    }

    /**
     * نفس الخطوة لعدة طلبات. ما لا ينطبق عليه الشرط يُترك مع سببه ولا يوقف الباقي.
     *
     * @param  list<int>  $ids
     * @return array{done:list<int>, skipped:array<int, string>}
     */
    public function bulk(array $ids, string $action, User $admin, ?int $courierId = null): array
    {
        $result = ['done' => [], 'skipped' => []];
        $unpaid = $this->unpaid(Order::whereKey($ids))->pluck('id')->flip();

        foreach (collect($ids)->unique()->sort() as $id) {
            if (isset($unpaid[$id])) {
                $result['skipped'][$id] = "#{$id} دفعته ما تأكدت";
                continue;
            }
            try {
                $this->advance($id, self::BULK[$action], $admin, $courierId);
                $result['done'][] = $id;
            } catch (ValidationException $e) {
                $result['skipped'][$id] = rtrim($e->validator->errors()->first(), '.');
            }
        }

        return $result;
    }

    /** يقفل الطلب ويتأكد أن حالته ما زالت كما رآها الأدمن */
    private function locked(int $id, ?string $from, \Closure $change): string
    {
        return DB::transaction(function () use ($id, $from, $change) {
            $order = Order::whereKey($id)->lockForUpdate()->first() ?? $this->refuse("ما في طلب برقم #{$id}.");
            if ($from !== null && $order->order_status !== $from) {
                $this->refuse("الطلب #{$id} تغيّر قبل لحظة، وحالته هلأ «" . self::STATUSES[$order->order_status][0] . '».');
            }

            return $change($order);
        });
    }

    private function give(Order $order, int $courierId, User $admin): User
    {
        $courier = User::where('role', 'courier')->where('is_active', true)->find($courierId) ?? $this->refuse('هالمندوب مو موجود أو حسابه موقوف.');
        $this->couriers->assign($order->id, $courier, $admin->id);
        $order->unsetRelation('delivery');

        return $courier;
    }

    private function receive(Order $order, User $admin): void
    {
        if ($order->payment_method === 'cash_on_delivery') {
            $this->refuse("الطلب #{$order->id} دفعه عند الاستلام، وبيتأكد لحاله وقت التسليم.");
        }
        $updated = $order->order_status === 'cancelled' ? 0
            : $order->payment()->where('status', 'pending')->update(['status' => 'paid', 'paid_at' => now(), 'collected_by' => $admin->id]);
        if (! $updated) {
            $this->refuse("ما في دفعة ناطرة تأكيد للطلب #{$order->id}.");
        }
    }

    private function refuse(string $message): never
    {
        throw ValidationException::withMessages(['order' => $message]);
    }
}
