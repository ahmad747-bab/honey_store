<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AuthCodeController;
use App\Http\Controllers\AuthTierController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\StoreController;
use App\Http\Middleware\SetLocale;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Route;

// ملاحظة: لغة الواجهة تُضبط تلقائياً لكل طلب عبر SetLocale (مسجّل في bootstrap/app.php)

// مسار تغيير اللغة
// تغيير اللغة: يُحفظ في الجلسة وفي كوكي لمدة سنة حتى يبقى عند التنقل والزيارات القادمة.
// من زر اللغة (fetch) يرجع 204 بدون إعادة تحميل، ومن رابط عادي يرجع للصفحة السابقة.
Route::get('/lang/{locale}', function (Request $request, string $locale) {
    if (in_array($locale, SetLocale::SUPPORTED, true)) {
        session(['locale' => $locale]);
        Cookie::queue(SetLocale::COOKIE, $locale, 60 * 24 * 365);
    }

    return $request->expectsJson() ? response()->noContent() : redirect()->back();
})->name('lang.switch');

// صفحات المتجر (المنتجات والأسعار من قاعدة البيانات)
Route::get('/', [StoreController::class, 'home'])->name('home');
Route::get('/honey-types', [StoreController::class, 'honeyTypes'])->name('honey-types');
Route::get('/bee-products', [StoreController::class, 'beeProducts'])->name('bee-products');
// كود QR على ملصق العبوة: يفتح بطاقة المنتج بالموقع، والتطبيق يقرأ نفس الرابط
Route::get('/p/{slug}', [StoreController::class, 'scanned'])->where('slug', '[a-z0-9-]+')->name('product.scan');
Route::get('/qr-labels', [StoreController::class, 'labels'])->name('qr-labels');
Route::get('/offers', [StoreController::class, 'offers'])->name('offers');
Route::post('/offers/reveal', [StoreController::class, 'revealSecret'])->middleware('throttle:20,1')->name('offers.reveal');

// المساعد الذكي بصفحة كاملة (نفس محادثة النافذة العائمة)
Route::get('/assistant', [ChatbotController::class, 'page'])->name('assistant');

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

    // نسيت كلمة المرور: رمز من 6 أرقام على البريد ثم كلمة مرور جديدة
    Route::get('/forgot-password', [AuthCodeController::class, 'showForgot'])->name('password.request');
    Route::post('/forgot-password', [AuthCodeController::class, 'sendResetCode'])
        ->middleware('throttle:auth-codes')
        ->name('password.email');
    Route::get('/reset-password', [AuthCodeController::class, 'showReset'])->name('password.reset');
    Route::post('/reset-password', [AuthCodeController::class, 'reset'])
        ->middleware('throttle:auth-codes')
        ->name('password.update');
});

Route::middleware('auth')->group(function () {
    Route::post('/access/logout', [AuthTierController::class, 'logout'])->name('auth.logout');

    // تأكيد البريد الإلكتروني برمز تحقق
    Route::get('/verify-email', [AuthCodeController::class, 'showVerify'])->name('verification.notice');
    Route::post('/verify-email', [AuthCodeController::class, 'verify'])
        ->middleware('throttle:auth-codes')
        ->name('verification.verify');
    Route::post('/verify-email/resend', [AuthCodeController::class, 'resendVerify'])
        ->middleware('throttle:auth-codes')
        ->name('verification.resend');

    // حسابي: المعلومات الشخصية والعناوين والطلبات
    Route::prefix('account')->name('account.')->group(function () {
        Route::get('/', [AccountController::class, 'profile'])->name('profile');
        Route::put('/profile', [AccountController::class, 'updateProfile'])->name('profile.update');
        Route::put('/password', [AccountController::class, 'updatePassword'])->name('password.update');

        Route::get('/addresses', [AccountController::class, 'addresses'])->name('addresses');
        Route::post('/addresses', [AccountController::class, 'storeAddress'])->name('addresses.store');
        Route::put('/addresses/{address}', [AccountController::class, 'updateAddress'])->whereNumber('address')->name('addresses.update');
        Route::post('/addresses/{address}/default', [AccountController::class, 'makeDefaultAddress'])->whereNumber('address')->name('addresses.default');
        Route::delete('/addresses/{address}', [AccountController::class, 'destroyAddress'])->whereNumber('address')->name('addresses.destroy');

        Route::get('/orders', [AccountController::class, 'orders'])->name('orders');
        Route::post('/orders/{order}/cancel', [AccountController::class, 'cancelOrder'])
            ->middleware('throttle:orders')
            ->whereNumber('order')
            ->name('orders.cancel');
    });

    // إنشاء طلب مسجّل في قاعدة البيانات (المستخدم يُؤخذ من الجلسة)
    Route::post('/orders', [OrderController::class, 'store'])
        ->middleware('throttle:orders')
        ->name('orders.store');
});

// مسار الشات بوت
Route::post('/chatbot/message', [ChatbotController::class, 'sendMessage'])
    ->middleware('throttle:chatbot')
    ->name('chatbot.message');

// صوت المساعد: جملة → WAV (Gemini)
Route::post('/chatbot/voice', [ChatbotController::class, 'voice'])
    ->middleware('throttle:chatbot-voice')
    ->name('chatbot.voice');

// التطبيق كصفحة: من المتصفح، ومن الشاشة الرئيسية على الآيفون. يُبنى من مشروع التطبيق إلى public/m
Route::get('/m/{path?}', function () {
    abort_unless(is_file($page = public_path('m/index.html')), 404);

    return response()->file($page, ['Cache-Control' => 'no-cache']);
})->where('path', '[^.]*')->withoutMiddleware('web')->name('app.web');
