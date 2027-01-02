<?php

namespace App\Services\Store;

use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\Payment;
use App\Models\StoreSetting;
use App\Models\User;
use App\Services\MobileApp\AppPush;
use App\Services\Notify\PageNotices;
use App\Support\Arabic;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * الدفع بشام كاش: الزبون يمسح باركود المتجر ويحوّل، ثم يرسل رقم العملية أو صورتها، والأدمن يتأكد من حسابه.
 * الإشعارات تُطلب وقت الحاجة (app()) لأنها نفسها تقرأ الطلبات.
 * لا يوجد ربط مباشر مع شام كاش، فلا يصير الطلب مدفوعاً إلا بتأكيد الأدمن (AdminOrders::confirmPayment).
 */
class ShamCash
{
    public const METHOD = 'sham_cash';

    /** حالة التحويل: due لم يصلنا شيء، sent بانتظار تأكيد المتجر، again لم نجد التحويل، paid وصل */
    public const DUE = 'due';
    public const SENT = 'sent';
    public const AGAIN = 'again';
    public const PAID = 'paid';

    /** مصاري طلب ملغى: owed وصلت ولازم ترجع للزبون، check قال إنه حوّل ولم نتأكد، returned رجعت، nothing فتّشنا وما وصل شي */
    public const OWED = 'owed';
    public const CHECK = 'check';
    public const RETURNED = 'returned';
    public const NOTHING = 'nothing';

    /** بداية ملاحظة الإلغاء التلقائي في سجل الطلب: ما وصل تحويله ضمن المهلة */
    public const EXPIRED = 'auto: ';

    public const RECEIPT_RULES = ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:10240'];

    private const FOLDER = 'sham-cash';

    // ===== حساب المتجر =====

    /** @return ?array{name:string, number:string, address:?string, qr:?string} address = الرمز الطويل تحت الباركود. null: الأدمن لم يضعه بعد، والزبون يأخذه بواتساب */
    public function account(): ?array
    {
        $saved = $this->saved();

        return $saved === null ? null : [
            'name' => $saved['name'], 'number' => $saved['number'], 'address' => $saved['address'] ?? null,
            // الرقم آخر الرابط يتغيّر مع كل صورة، فلا يبقى الباركود القديم عند أحد
            'qr'   => $saved['qr'] ? route('sham-cash.qr', ['v' => substr(md5($saved['qr']), 0, 8)]) : null,
        ];
    }

    /** @param array{name:string, number:string, address?:?string} $data */
    public function saveAccount(array $data, ?UploadedFile $qr): void
    {
        $old = $this->saved()['qr'] ?? null;
        $new = $qr?->store(self::FOLDER, 'local') ?: $old;
        StoreSetting::updateOrCreate(['name' => self::METHOD], ['value' => ['name' => trim($data['name']), 'number' => trim($data['number']), 'address' => trim((string) ($data['address'] ?? '')) ?: null, 'qr' => $new]]);
        if ($old && $old !== $new) {
            Storage::disk('local')->delete($old);
        }
    }

    public function qrImage(): ?StreamedResponse
    {
        return $this->file($this->saved()['qr'] ?? null, 'public, max-age=86400');
    }

    private function saved(): ?array
    {
        return StoreSetting::find(self::METHOD)?->value;
    }

    // ===== تحويل الزبون =====

    /** @return ?array{state:string, number:?string, at:?\Illuminate\Support\Carbon} null: الطلب ليس شام كاش أو انلغى */
    public function transfer(Order $order): ?array
    {
        $payment = $order->payment;
        if ($order->payment_method !== self::METHOD || ! $payment || ! in_array($payment->status, ['pending', 'paid'], true) || $order->order_status === 'cancelled') {
            return null;
        }

        return ['state' => $this->state($payment), 'number' => $payment->transaction_ref, 'at' => $payment->sent_at];
    }

    /** "حوّلت": رقم العملية أو صورتها، واحد منهما يكفي. يقدر يعيدها ليصحّح ما دامت الدفعة لم تتأكد */
    public function send(User $user, int $orderId, ?string $number, ?UploadedFile $receipt): bool
    {
        $number = trim(Arabic::digits((string) $number));
        if ($number === '' && $receipt === null) {
            throw ValidationException::withMessages(['number' => __('اكتب رقم العملية أو ارفع صورة التحويل.')]);
        }
        $path = $receipt?->store(self::FOLDER . '/receipts', 'local') ?: null;

        [$sent, $old] = DB::transaction(function () use ($user, $orderId, $number, $path) {
            $order = Order::whereKey($orderId)->where('user_id', $user->id)->lockForUpdate()->first();
            $transfer = $order ? $this->transfer($order) : null;
            if (! $transfer || $transfer['state'] === self::PAID) {
                return [false, $path];
            }
            $old = $order->payment->receipt_path;
            $order->payment->update(['transaction_ref' => $number ?: null, 'receipt_path' => $path, 'sent_at' => now(), 'not_found_at' => null]);

            return [true, $old];
        });
        if ($old) {
            Storage::disk('local')->delete($old);
        }
        if ($sent) {
            app(PageNotices::class)->admins("payment-{$orderId}");
            defer(fn () => app(AppPush::class)->transferSent($orderId));
        }

        return $sent;
    }

    // ===== الأدمن =====

    public function receipt(int $orderId): ?StreamedResponse
    {
        return $this->file(Payment::where('order_id', $orderId)->value('receipt_path'), 'private, no-store');
    }

    public function receiptIsImage(Payment $payment): bool
    {
        return $payment->receipt_path !== null && ! str_ends_with($payment->receipt_path, '.pdf');
    }

    /**
     * طلبات تانية انبعت معها نفس رقم العملية: التحويل الواحد لا يدفع طلبين إلا إذا كان مبلغه يغطيهم.
     * المسافات والشرطات لا تفرق. التحويل الذي قلنا إنه لم يصل لا يُحسب.
     *
     * @return Collection<int, Order>
     */
    public function sameNumber(Payment $payment): Collection
    {
        $plain = fn (string $value) => "regexp_replace(lower({$value}), '[[:space:]._#/-]+', '', 'g')";
        if ($payment->transaction_ref === null || $payment->sent_at === null) {
            return collect();
        }

        return Order::with('user', 'payment')->whereKeyNot($payment->order_id)->where('payment_method', self::METHOD)
            ->whereHas('payment', fn ($q) => $q->whereNotNull('sent_at')->where('status', '<>', 'failed')
                ->whereRaw($plain('transaction_ref') . ' = ' . $plain('?') . ' AND ' . $plain('transaction_ref') . " <> ''", [$payment->transaction_ref]))
            ->orderBy('id')->get();
    }

    /** جواب المتجر عن مصاري الزبون، بالموقع والتطبيق. $what: paid تأكدت، unpaid ما لقيناها، refunded رجعت له، nothing ما وصل شي لطلبه الملغى */
    public function tellCustomer(int $orderId, string $what): void
    {
        DB::afterCommit(function () use ($orderId, $what) {
            app(PageNotices::class)->customer($orderId, $what);
            defer(fn () => app(AppPush::class)->transferAnswered($orderId, ['paid' => 'payment_confirmed', 'refunded' => 'payment_refunded'][$what] ?? 'payment_not_found'));
        });
    }

    public function state(Payment $payment): string
    {
        return match (true) {
            $payment->status === 'paid'     => self::PAID,
            $payment->sent_at !== null      => self::SENT,
            $payment->not_found_at !== null => self::AGAIN,
            default                         => self::DUE,
        };
    }

    /** مدفوع مسبقاً ولم تتأكد دفعته: لا يطلع من المتجر بلا سؤال */
    public static function waits(Order $order): bool
    {
        return $order->payment_method !== 'cash_on_delivery' && ($order->payment?->status ?? 'pending') === 'pending';
    }

    // ===== المهلة، والطلب الملغى ومصاريه =====

    /** آخر موعد للتحويل قبل أن يُلغى الطلب وحده. null: دفع، أو أرسل تحويله، أو بدأ التجهيز. (لم نجد تحويله = مهلة جديدة) */
    public function payBefore(Order $order): ?Carbon
    {
        $payment = $order->payment;
        if ($order->order_status !== 'pending' || $order->payment_method !== self::METHOD || $payment?->status !== 'pending' || $payment->sent_at !== null) {
            return null;
        }

        return ($payment->not_found_at ?? $order->created_at)->copy()->addHours((int) config('store.order_limits.unpaid_hours'));
    }

    /** @return ?string OWED أو CHECK أو RETURNED أو NOTHING. null: الطلب غير ملغى، أو لم يدفع أحد شيئاً */
    public function refund(Order $order): ?string
    {
        $payment = $order->payment;
        if ($order->order_status !== 'cancelled' || $order->payment_method !== self::METHOD || ! $payment) {
            return null;
        }

        return match (true) {
            $payment->status === 'paid'     => self::OWED,
            $payment->status === 'refunded' => self::RETURNED,
            $payment->sent_at === null      => null,
            default                         => $payment->status === 'pending' ? self::CHECK : self::NOTHING,
        };
    }

    /** ما يلزم الزبون يعرفه عن مصاري طلبه، جملة واحدة للموقع والتطبيق. @return ?array{ar:string, en:string} */
    public function note(Order $order): ?array
    {
        if ($before = $this->payBefore($order)) {
            $at = $before->timezone(config('store.timezone'));

            return [
                'ar' => "حوّل المبلغ قبل الساعة {$at->format('H:i')} من يوم {$at->copy()->locale('ar')->translatedFormat('l')}، وإلا يُلغى الطلب تلقائياً.",
                'en' => "Please send the amount before {$at->format('H:i')} on {$at->copy()->locale('en')->translatedFormat('l')}, or the order is cancelled automatically.",
            ];
        }
        $amount = number_format((float) $order->payment?->amount);

        return match ($this->refund($order)) {
            self::OWED     => ['ar' => "سنعيد إليك {$amount} ليرة على حسابك في شام كاش.", 'en' => "We will return {$amount} SYP to your Sham Cash account."],
            self::CHECK    => ['ar' => 'نتأكد من تحويلك، وإن وصلنا نعيده إليك كاملاً.', 'en' => 'We are checking your transfer. If it reached us, we will return it in full.'],
            self::RETURNED => ['ar' => "أعدنا إليك {$amount} ليرة على حسابك في شام كاش.", 'en' => "We returned {$amount} SYP to your Sham Cash account."],
            self::NOTHING  => ['ar' => 'لم نجد تحويلاً لهذا الطلب. إن كنت حوّلت المبلغ، راسلنا على واتساب.', 'en' => 'We found no transfer for this order. If you sent the money, message us on WhatsApp.'],
            default        => self::expired($order->events) ? self::expiredWords() : null,
        };
    }

    /** ألغي وحده لأن تحويله لم يصل. @param Collection<int, OrderStatusEvent> $events */
    public static function expired(Collection $events): bool
    {
        return $events->contains(fn (OrderStatusEvent $e) => $e->status === 'cancelled' && str_starts_with((string) $e->note, self::EXPIRED));
    }

    /** @return array{ar:string, en:string} */
    public static function expiredWords(): array
    {
        $hours = (int) config('store.order_limits.unpaid_hours');

        return ['ar' => "لم يصلنا تحويل شام كاش خلال {$hours} ساعة. يمكنك طلبه من جديد متى شئت.", 'en' => "Your Sham Cash transfer did not reach us within {$hours} hours. You can order again any time."];
    }

    private function file(?string $path, string $cache): ?StreamedResponse
    {
        return $path === null || ! Storage::disk('local')->exists($path) ? null
            : Storage::disk('local')->response($path, null, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => $cache], 'inline');
    }
}
