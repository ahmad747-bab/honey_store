<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Session;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\AuthTierController;

// مسار تغيير اللغة
Route::get('/lang/{locale}', function ($locale) {
    if (in_array($locale, ['ar', 'en'], true)) {
        Session::put('locale', $locale);
        App::setLocale($locale);
    }

    return redirect()->back();
});

// صفحة الدخول وإنشاء الحساب وشرائح الزبائن
Route::get('/access', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return app(AuthTierController::class)->showAccessForm();
})->name('auth.access');

Route::post('/access/login', [AuthTierController::class, 'login'])->name('auth.login.submit');
Route::post('/access/register', [AuthTierController::class, 'register'])->name('auth.register.submit');
Route::post('/access/logout', [AuthTierController::class, 'logout'])->name('auth.logout');

// الصفحة الرئيسية
Route::get('/', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('welcome');
});

// صفحة من نحن
Route::get('/about', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('about');
});

// صفحة الرؤية
Route::get('/vision', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('vision');
});

// صفحة الرسالة
Route::get('/mission', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('mission');
});

// صفحة الأهداف
Route::get('/goals', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('goals');
});

// صفحة لماذا نحن
Route::get('/why', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('why');
});

// صفحة أنواع العسل الملكي
Route::get('/honey-types', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('honey-types');
});

// صفحة منتجات خلية النحل
Route::get('/bee-products', function () {
    App::setLocale(Session::get('locale', 'ar'));
    return view('bee-products');
})->name('bee-products');

// مسار الشات بوت
Route::post('/chatbot/message', [ChatbotController::class, 'sendMessage'])->name('chatbot.message');