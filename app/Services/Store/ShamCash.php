<?php

namespace App\Services\Store;

use App\Models\Order;
use App\Models\Payment;
use App\Models\StoreSetting;
use App\Models\User;
use App\Services\MobileApp\AppPush;
use App\Services\Notify\PageNotices;
use App\Support\Arabic;
use Illuminate\Http\UploadedFile;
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

    /** تأكدت الدفعة وحدها، أو ما لقيناها: خبر للزبون بالموقع والتطبيق */
    public function tellCustomer(int $orderId, bool $found): void
    {
        DB::afterCommit(function () use ($orderId, $found) {
            app(PageNotices::class)->customer($orderId, $found ? 'paid' : 'unpaid');
            defer(fn () => app(AppPush::class)->transferAnswered($orderId, $found));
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

    private function file(?string $path, string $cache): ?StreamedResponse
    {
        return $path === null || ! Storage::disk('local')->exists($path) ? null
            : Storage::disk('local')->response($path, null, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => $cache], 'inline');
    }
}
