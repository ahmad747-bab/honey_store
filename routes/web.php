<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Session;

// مسار تغيير اللغة
Route::get('/lang/{locale}', function ($locale) {
    if (in_array($locale, ['ar', 'en'], true)) {
        Session::put('locale', $locale);
        App::setLocale($locale);
    }

    return redirect()->back();
});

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

use App\Http\Controllers\AddressController;

Route::middleware('auth')->prefix('addresses')->group(function () {
    Route::get('/', [AddressController::class, 'index']);
    Route::post('/', [AddressController::class, 'store']);
    Route::put('/{id}', [AddressController::class, 'update']);
    Route::patch('/{id}/default', [AddressController::class, 'setDefault']);
    Route::delete('/{id}', [AddressController::class, 'destroy']);
});

use App\Http\Controllers\DeliveryController;

Route::middleware('auth')->prefix('deliveries')->group(function () {
    Route::get('/', [DeliveryController::class, 'index']);
    Route::get('/{id}', [DeliveryController::class, 'show']);
    Route::post('/assign', [DeliveryController::class, 'assign']);
    Route::patch('/{id}/status', [DeliveryController::class, 'updateStatus']);
});

use App\Http\Controllers\CheckoutController;

Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');