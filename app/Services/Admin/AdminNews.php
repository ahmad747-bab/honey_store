<?php

namespace App\Services\Admin;

use App\Models\BusinessProfile;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\Payment;
use App\Models\SupportMessage;
use App\Models\User;
use App\Services\Delivery\FailedDelivery;
use App\Services\MobileApp\AppCourier;
use App\Services\Store\ShamCash;
use App\Support\Arabic;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;

/**
 * تنبيهات اللوحة: كل ما يصل من برّا (زبون، مورد، تاجر، مندوب). ما يفعله الأدمن بنفسه لا يُكتب هنا.
 * تُقرأ من أحداث المتجر نفسها، ونحفظ لكل أدمن المقروء منها فقط.
 *
 * القاعدة: ما ينتظر جواب الأدمن يرن ويُعدّ على الجرس، وحركة المندوب ترن رنّة خفيفة بلا عدّ، والباقي يُكتب فقط.
 * ما يرن هنا يصل أيضاً إشعاراً لجهاز الأدمن واللوحة مسكّرة (PageNotices::admins).
 */
class AdminNews
{
    /** النوع ← الصفحة، اسم المتغيّر في رابطها، الأيقونة، والرنّة (order أو other: ينتظر جواباً، soft: للعلم، null: بلا رنّة) */
    private const KINDS = [
        'order'     => ['admin.orders', 'order', 'orders', 'order'],
        'payment'   => ['admin.orders', 'order', 'wallet', 'other'],
        'supply'    => ['admin.suppliers', 'supply', 'suppliers', 'other'],
        'business'  => ['admin.business', 'account', 'business', 'other'],
        'message'   => ['admin.messages', 'message', 'messages', 'other'],
        'refund'    => ['admin.orders', 'order', 'wallet', 'other'],
        'cancelled' => ['admin.orders', 'order', 'close', null],
        'failed'    => ['admin.orders', 'order', 'alert', 'other'],
        'started'   => ['admin.orders', 'order', 'route', 'soft'],
        'delivered' => ['admin.orders', 'order', 'done', 'soft'],
    ];

    private const SHOWN = 40;
    private const RING_HOURS = 12;   // أقدم من هيك: يبقى رقماً على الجرس بلا رنّة
    private const SOFT_MINUTES = 15;
    private const NEW_DAYS = 7;

    public function __construct(private readonly AdminSuppliers $suppliers, private readonly AppCourier $couriers, private readonly ShamCash $shamCash)
    {
    }

    /** @return list<array{key:string, kind:string, icon:string, title:string, text:string, url:string, when:string, new:bool, rings:bool, tone:?string}> الأحدث أولاً */
    public function list(User $admin): array
    {
        $read = $this->read($admin);

        return collect([...$this->orders(), ...$this->payments(), ...$this->supplies(), ...$this->business(), ...$this->messages(), ...$this->failures(), ...$this->endings(), ...$this->starts()])
            ->sortByDesc('at')->take(self::SHOWN)
            ->map(function (array $n) use ($read) {
                [$page, $name, $icon, $tone] = self::KINDS[$n['kind']];
                $soft = $tone === 'soft';
                // جديد = يرن وينتظر الأدمن ولم يشفه بعد
                $new = $tone && ! $soft && ! $n['handled'] && ! in_array($n['key'], $read, true) && $n['at']->gte(now()->subDays(self::NEW_DAYS));

                return [
                    'key' => $n['key'], 'kind' => $n['kind'], 'icon' => $icon, 'title' => $n['title'], 'text' => $n['text'],
                    'url' => route($page, [$name => $n['id']]), 'when' => Arabic::ago($n['at']),
                    'new' => $new, 'tone' => $tone,
                    'rings' => $soft ? $n['at']->gte(now()->subMinutes(self::SOFT_MINUTES)) : $new && $n['at']->gte(now()->subHours(self::RING_HOURS)),
                ];
            })->values()->all();
    }

    /** @param list<string> $keys */
    public function markRead(User $admin, array $keys): void
    {
        Cache::forever("admin-news:{$admin->id}", array_slice(array_values(array_unique([...$this->read($admin), ...$keys])), -300));
    }

    private function read(User $admin): array
    {
        return Cache::get("admin-news:{$admin->id}", []);
    }

    // ===== المصادر =====

    private function orders(): array
    {
        return Order::with('user', 'address')->latest('created_at')->limit(self::SHOWN)->get()
            ->map(fn (Order $o) => $this->item('order', $o->id, $o->created_at, 'طلب جديد ' . $this->number($o->id),
                $this->line([$o->user?->full_name, $o->address?->city, number_format((float) $o->total_price) . ' ليرة']), $o->order_status !== 'pending'))->all();
    }

    /** زبون حوّل شام كاش. كل إرسال جديد تنبيه جديد */
    private function payments(): array
    {
        return Payment::with('order.user')->whereNotNull('sent_at')->latest('sent_at')->limit(self::SHOWN)->get()
            ->map(function (Payment $p) {
                $waiting = $p->status === 'pending' && $p->order->order_status !== 'cancelled';   // انلغى: صار خبره مع المصاري اللي لازم ترجع

                return $this->item('payment', $p->order_id, $p->sent_at, 'تحويل شام كاش للطلب ' . $this->number($p->order_id),
                    $this->line([$p->order->user?->full_name, number_format((float) $p->amount) . ' ليرة', $waiting ? 'شيّك حسابك وأكّد' : null]), ! $waiting, '-r' . $p->sent_at->timestamp);
            })->all();
    }

    private function supplies(): array
    {
        return array_map(fn (array $a) => $this->item('supply', $a['id'], $a['at'], "جواب من {$a['name']}", "{$a['text']} ({$this->number($a['id'])})", $a['handled']), $this->suppliers->answers(self::SHOWN));
    }

    /** طلب الحساب نفسه، ثم كل رد من صاحبه، ثم كل تعديل لملفه بعد قرار */
    private function business(): array
    {
        return BusinessProfile::sent()->with('user')->orderByRaw("CASE WHEN approval_status = 'pending' THEN 0 ELSE 1 END")->latest('id')->limit(self::SHOWN)->get()->flatMap(function (BusinessProfile $p) {
            $name = $p->business_name ?: $p->user?->full_name;
            $steps = $p->reviews ?? [];
            $waiting = $p->approval_status === 'pending' && $p->info_requested_at === null;
            // طلب التطبيق يبدأ من لحظة إرساله، لا من لحظة إنشاء الحساب
            $sentAt = $steps ? null : ($p->application['submittedAt'] ?? null);
            $news = [['', $sentAt ? CarbonImmutable::parse($sentAt) : $p->created_at, "{$p->typeLabel()} جديد" . ($waiting && ! $steps ? ' بدو موافقة' : ''), $this->line([$name, $name === $p->user?->full_name ? null : $p->user?->full_name])]];
            foreach ($steps as $n => $step) {
                if ($step['decision'] === 'reply') {
                    $news[] = ["-r{$n}", CarbonImmutable::parse($step['at']), "رد من {$name}", 'بعت اللي ناقص بملفه' . ($waiting && $n === count($steps) - 1 ? '، وناطر قرارك' : '')];
                }
            }
            if ($waiting && $steps && end($steps)['decision'] !== 'reply') {
                $sent = max($p->application['submittedAt'] ?? '', $p->application['license']['submittedAt'] ?? '') ?: end($steps)['at'];
                $news[] = ['-e' . count($steps), CarbonImmutable::parse($sent), "{$name} عدّل ملفه", 'بعته من جديد، وناطر قرارك'];
            }

            // الأخير وحده ينتظر القرار، وما قبله صار من الماضي
            return array_map(fn (int $i) => $this->item('business', $p->id, $news[$i][1], $news[$i][2], $news[$i][3], ! $waiting || $i < count($news) - 1, $news[$i][0]), array_keys($news));
        })->all();
    }

    private function messages(): array
    {
        return SupportMessage::latest('id')->limit(self::SHOWN)->get()
            ->map(fn (SupportMessage $m) => $this->item('message', $m->id, $m->created_at, "رسالة من {$m->full_name}", $m->subject, $m->status !== 'new'))->all();
    }

    /** المندوب ما قدر يسلّم: ناطر الأدمن يقرر. كل محاولة تنبيه، والأخيرة وحدها تنتظر */
    private function failures(): array
    {
        $last = [];

        return OrderStatusEvent::with('order.user', 'order.delivery.courier')->where('status', 'failed')->latest('id')->limit(self::SHOWN)->get()
            ->map(function (OrderStatusEvent $e) use (&$last) {
                $waiting = ! isset($last[$e->order_id]) && FailedDelivery::of($e->order->delivery, $e->order);
                $last[$e->order_id] = true;

                return $this->item('failed', $e->order_id, $e->created_at, ($e->order->delivery?->courier?->first_name ?? 'المندوب') . ' ما قدر يسلّم الطلب ' . $this->number($e->order_id),
                    $this->line([$e->order->user?->full_name, mb_substr((string) $e->note, 9)]), ! $waiting, "-r{$e->id}");
            })->all();
    }

    /** زبون لغى طلبه (إذا كان دافعه: ناطر الأدمن يرجّعله مصاريه)، أو انلغى لحاله لأنه ما اندفع، أو المندوب سلّمه من تطبيقه */
    private function endings(): array
    {
        return OrderStatusEvent::with('order.user', 'order.payment', 'order.delivery.courier')
            ->where(fn ($q) => $q->where(['status' => 'cancelled', 'note' => 'customer'])->orWhere(fn ($q) => $q->where('status', 'cancelled')->where('note', 'like', ShamCash::EXPIRED . '%'))
                ->orWhere(fn ($q) => $q->where(['status' => 'delivered', 'note' => 'courier'])))
            ->latest('id')->limit(self::SHOWN)->get()->map(function (OrderStatusEvent $e) {
                $customer = $e->order->user?->full_name ?? 'الزبون';
                $id = $this->number($e->order_id);
                $amount = number_format((float) $e->order->payment?->amount) . ' ليرة';
                $refund = $e->status === 'cancelled' && $e->note === 'customer' ? $this->shamCash->refund($e->order) : null;
                [$title, $text] = match (true) {
                    $e->status === 'delivered'    => ["وصل الطلب {$id}", $this->line([$customer, ($by = $e->order->delivery?->courier?->full_name) ? "مع {$by}" : null])],
                    $refund === ShamCash::OWED    => ["رجّع {$amount} لـ{$customer}", "لغى الطلب {$id} وكان دافعه شام كاش"],
                    $refund === ShamCash::CHECK   => ["لغى {$customer} طلبه بعد ما حوّل", "الطلب {$id}: شيّك إذا وصلك {$amount} لترجّعها"],
                    $e->note !== 'customer'       => ["انلغى الطلب {$id} لحاله", $this->line([$customer, mb_substr($e->note, mb_strlen(ShamCash::EXPIRED))])],
                    default                       => ["انلغى الطلب {$id}", "{$customer} لغاه قبل ما يتجهّز" . ($refund === ShamCash::RETURNED ? '، ورجعتله مصاريه' : '')],
                };

                return $this->item($refund ? 'refund' : $e->status, $e->order_id, $e->created_at, $title, $text, ! in_array($refund, [ShamCash::OWED, ShamCash::CHECK], true));
            })->all();
    }

    /** المندوب بلّش يتوجه للزبون: من حالة الطلب، أو من مشاركة موقعه إذا الطلب كان طالع معه من قبل */
    private function starts(): array
    {
        $events = OrderStatusEvent::with('order.user', 'order.address', 'order.delivery.courier')->where(['status' => 'out_for_delivery', 'note' => 'courier'])->latest('id')->limit(self::SHOWN)->get()
            ->map(fn (OrderStatusEvent $e) => [$e->order, $e->created_at]);
        $shared = Delivery::with('order.user', 'order.address', 'order.delivery.courier')->whereNotNull('courier_id')->whereHas('order', fn ($q) => $q->where('order_status', 'out_for_delivery'))->whereNotIn('order_id', $events->map(fn ($e) => $e[0]->id))->get()
            ->map(fn (Delivery $d) => [$d->order, ($at = $this->couriers->tracking($d)['startedAt']) ? CarbonImmutable::parse($at) : null])->filter(fn ($e) => $e[1]);

        return $events->toBase()->concat($shared)->map(fn (array $e) => $this->item('started', $e[0]->id, $e[1], ($e[0]->delivery?->courier?->first_name ?? 'المندوب') . ' بلّش توصيل الطلب ' . $this->number($e[0]->id),
            $this->line([$e[0]->user?->full_name, $e[0]->address?->area ?: $e[0]->address?->city]), true))->all();
    }

    private function item(string $kind, int $id, ?CarbonInterface $at, string $title, string $text, bool $handled, string $step = ''): array
    {
        return ['key' => "{$kind}-{$id}{$step}", 'kind' => $kind, 'id' => $id, 'at' => $at ?? CarbonImmutable::createFromTimestamp(0), 'title' => $title, 'text' => $text, 'handled' => $handled];
    }

    /** # تبقى قبل الرقم داخل النص العربي، وفي إشعار المتصفح أيضاً */
    private function number(int $id): string
    {
        return "\u{2066}#{$id}\u{2069}";
    }

    private function line(array $parts): string
    {
        return implode('، ', array_filter($parts));
    }
}
