<?php

namespace App\Console\Commands;

use App\Models\Order;
use App\Services\Store\Contracts\OrderService;
use Illuminate\Console\Command;

/**
 * تغيير حالة طلب من التيرمنال (حتى تُبنى لوحة الإدارة) — يظهر التغيير في "طلباتي" بالموقع وفي التطبيق.
 *
 *   php artisan store:order-status                       ← آخر الطلبات وحالاتها
 *   php artisan store:order-status 49 confirmed          ← مؤكَّد
 *   php artisan store:order-status 49 preparing          ← قيد التجهيز
 *   php artisan store:order-status 49 out_for_delivery   ← في الطريق
 *   php artisan store:order-status 49 delivered          ← تم التوصيل
 *   php artisan store:order-status 49 cancelled          ← إلغاء (تعود الكميات للمخزون)
 */
class ChangeOrderStatus extends Command
{
    protected $signature = 'store:order-status
                            {order? : رقم الطلب}
                            {status? : confirmed | preparing | out_for_delivery | delivered | cancelled}
                            {--note= : ملاحظة تُسجَّل مع التغيير}';

    protected $description = 'عرض الطلبات وتغيير حالة طلب (تتبع الطلب في الموقع والتطبيق)';

    public function handle(OrderService $orders): int
    {
        $statuses = config('store.order_statuses');

        if (! $this->argument('order')) {
            $rows = Order::with('user')->latest('id')->take(15)->get()->map(fn (Order $o) => [
                $o->id,
                $o->user?->full_name,
                $o->created_at?->timezone(config('store.timezone', 'Asia/Damascus'))->format('Y-m-d H:i'),
                (int) $o->total_items,
                number_format((float) $o->total_price),
                ($statuses[$o->order_status]['ar'] ?? $o->order_status) . ' (' . $o->order_status . ')',
            ]);
            $this->table(['#', 'الزبون', 'التاريخ', 'قطع', 'المجموع', 'الحالة'], $rows->all());
            $this->line('للتغيير: php artisan store:order-status <رقم> <' . implode('|', array_diff(array_keys($statuses), ['pending'])) . '>');

            return self::SUCCESS;
        }

        $status = (string) $this->argument('status');
        $result = $orders->setStatus((int) $this->argument('order'), $status, $this->option('note'));

        return match ($result) {
            OrderService::STATUS_UPDATED => $this->done("✔ الطلب #{$this->argument('order')}: " . ($statuses[$status]['ar'] ?? $status)),
            OrderService::NOT_FOUND      => $this->failWith('رقم الطلب غير موجود.'),
            OrderService::STATUS_LOCKED  => $this->failWith('هذا الطلب مُسلَّم أو ملغى، ولا تتغير حالته.'),
            default                      => $this->failWith('الحالة يجب أن تكون: ' . implode(' | ', array_diff(array_keys($statuses), ['pending']))),
        };
    }

    private function done(string $message): int
    {
        $this->info($message);

        return self::SUCCESS;
    }

    private function failWith(string $message): int
    {
        $this->error($message);

        return self::FAILURE;
    }
}
