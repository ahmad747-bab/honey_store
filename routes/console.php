<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// تذكير "قرّب يخلص عسلك" الساعة 6 مساءً بتوقيت المتجر (يعمل ما دام php artisan schedule:work شغّالاً)
Schedule::command('store:push reminders')->dailyAt('18:00')->timezone(config('store.timezone'));
