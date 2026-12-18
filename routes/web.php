<?php

use App\Http\Controllers\AuthTierController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\StoreController;
use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;

// ملاحظة: لغة الواجهة تُضبط تلقائياً لكل طلب عبر SetLocale (مسجّل في bootstrap/app.php)

// مسار تغيير اللغة
Route::get('/lang/{locale}', function (string $locale) {
    if (in_array($locale, SetLocale::SUPPORTED, true)) {
        session(['locale' => $locale]);
    }

    return redirect()->back();
})->name('lang.switch');

// صفحات المتجر (المنتجات والأسعار من قاعدة البيانات)
Route::get('/', [StoreController::class, 'home'])->name('home');
Route::get('/honey-types', [StoreController::class, 'honeyTypes'])->name('honey-types');
Route::get('/bee-products', [StoreController::class, 'beeProducts'])->name('bee-products');

// الصفحات التعريفية
Route::view('/about', 'about')->name('about');
Route::view('/vision', 'vision')->name('vision');
Route::view('/mission', 'mission')->name('mission');
Route::view('/goals', 'goals')->name('goals');
Route::view('/why', 'why')->name('why');

// الدخول وإنشاء الحساب (للزوار فقط)
Route::middleware('guest')->group(function () {
    Route::get('/access', [AuthTierController::class, 'showAccessForm'])->name('auth.access');
    Route::post('/access/login', [AuthTierController::class, 'login'])
        ->middleware('throttle:login')
        ->name('auth.login.submit');
    Route::post('/access/register', [AuthTierController::class, 'register'])
        ->middleware('throttle:register')
        ->name('auth.register.submit');
});

Route::middleware('auth')->group(function () {
    Route::post('/access/logout', [AuthTierController::class, 'logout'])->name('auth.logout');

    // إنشاء طلب مسجّل في قاعدة البيانات (المستخدم يُؤخذ من الجلسة)
    Route::post('/orders', [OrderController::class, 'store'])
        ->middleware('throttle:orders')
        ->name('orders.store');
});

// مسار الشات بوت
Route::post('/chatbot/message', [ChatbotController::class, 'sendMessage'])
    ->middleware('throttle:chatbot')
    ->name('chatbot.message');
