<?php

use App\Services\Store\Contracts\OrderService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// تذكير "قرّب يخلص عسلك" الساعة 6 مساءً بتوقيت المتجر (يعمل ما دام php artisan schedule:work شغّالاً)
Schedule::command('store:push reminders')->dailyAt('18:00')->timezone(config('store.timezone'));

// طلبات شام كاش التي لم يصل تحويلها ضمن المهلة. (واللوحة وصفحات الطلبات تفحصها أيضاً: CancelUnpaidOrders)
Schedule::call(fn (OrderService $orders) => $orders->cancelUnpaid())->hourly()->name('cancel-unpaid-orders');
