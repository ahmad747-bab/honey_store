<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\BusinessController;
use App\Http\Controllers\Admin\CouriersController;
use App\Http\Controllers\Admin\HomeController;
use App\Http\Controllers\Admin\LiveController;
use App\Http\Controllers\Admin\MessagesController;
use App\Http\Controllers\Admin\NewsController;
use App\Http\Controllers\Admin\OffersController;
use App\Http\Controllers\Admin\OrdersController;
use App\Http\Controllers\Admin\ProductsController;
use App\Http\Controllers\Admin\ShamCashController;
use App\Http\Controllers\Admin\SuppliersController;
use App\Http\Controllers\AuthCodeController;
use App\Http\Controllers\AuthTierController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\CourierPageController;
use App\Http\Controllers\NotifyController;
use App\Http\Controllers\OrderPaymentController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\StoreController;
use App\Http\Controllers\SupplierPageController;
use App\Http\Controllers\TrackPageController;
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

// سياسات المتجر
Route::view('/privacy', 'privacy')->name('privacy');
Route::view('/terms', 'terms')->name('terms');
Route::view('/returns', 'returns')->name('returns');

// باركود حساب المتجر على شام كاش (نفسه للموقع والتطبيق)
Route::get('/sham-cash/qr', [OrderPaymentController::class, 'qr'])->name('sham-cash.qr');

// صفحة المورد: رابط خاص يصله بواتساب، بلا حساب (الرمز في الرابط هو ما يعرّفه)
Route::controller(SupplierPageController::class)->prefix('supplier/{token}')->name('supplier.')->group(function () {
    Route::get('/', 'show')->name('page');
    Route::get('/stamp', 'stamp')->name('stamp');
    Route::post('/answer/{supply}', 'answer')->whereNumber('supply')->name('answer');
    Route::post('/price', 'price')->name('price');
    Route::post('/prices', 'prices')->name('prices');
});

// صفحة المندوب (رابط ثابت لكل مندوب)، وتتبّع الزبون لطلبه (رابط لكل طلب). بلا حساب مثل صفحة المورد
Route::controller(CourierPageController::class)->prefix('courier/{token}')->name('courier.')->group(function () {
    Route::get('/', 'show')->name('page');
    Route::get('/state', 'state')->name('state');
    Route::post('/{delivery}/location', 'locate')->whereNumber('delivery')->name('locate');
    Route::post('/{delivery}/{step}', 'step')->whereNumber('delivery')->whereIn('step', ['start', 'stop', 'arrived', 'delivered', 'failed'])->name('step');
});
Route::controller(TrackPageController::class)->prefix('track/{token}')->name('track.')->group(function () {
    Route::get('/', 'show')->name('page');
    Route::get('/live', 'live')->name('live');
});

// تفعيل التنبيهات على الجوال من نفس هالصفحات، وملف إضافتها للشاشة الرئيسية (الآيفون بيشترطه)
foreach (['supplier' => 'supplier', 'courier' => 'courier', 'track' => 'order'] as $page => $owner) {
    Route::controller(NotifyController::class)->prefix("{$page}/{token}")->name("{$page}.")->group(function () use ($owner) {
        Route::post('/notify', 'on')->defaults('owner', $owner)->name('notify');
        Route::delete('/notify', 'off')->defaults('owner', $owner)->name('notify.off');
        Route::get('/app.webmanifest', 'app')->defaults('owner', $owner)->name('app');
    });
}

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

        Route::post('/business', [AccountController::class, 'updateBusiness'])->middleware('throttle:10,1')->name('business.update');
        Route::get('/orders', [AccountController::class, 'orders'])->middleware('unpaid')->name('orders');
        Route::post('/notify', [NotifyController::class, 'on'])->defaults('owner', 'customer')->name('notify');
        Route::delete('/notify', [NotifyController::class, 'off'])->defaults('owner', 'customer')->name('notify.off');
        Route::get('/orders/{order}/pay', [OrderPaymentController::class, 'show'])->middleware('unpaid')->whereNumber('order')->name('orders.pay');
        Route::post('/orders/{order}/pay', [OrderPaymentController::class, 'send'])->middleware('throttle:20,1,transfers')->whereNumber('order')->name('orders.pay.send');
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

// لوحة الإدارة: لحساب الأدمن فقط
Route::middleware(['auth', 'admin', 'unpaid'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', HomeController::class)->name('home');
    Route::get('/live', LiveController::class)->name('live');   // التحديث الحي
    Route::post('/news/read', NewsController::class)->name('news.read');   // تنبيهات الجرس
    Route::post('/notify', [NotifyController::class, 'on'])->defaults('owner', 'admin')->name('notify');
    Route::delete('/notify', [NotifyController::class, 'off'])->defaults('owner', 'admin')->name('notify.off');

    Route::controller(OrdersController::class)->prefix('orders')->group(function () {
        Route::get('/', 'index')->name('orders');
        Route::get('/waiting', 'waiting')->name('orders.waiting');
        Route::post('/bulk', 'bulk')->name('orders.bulk');
        Route::post('/{order}/advance', 'advance')->whereNumber('order')->name('orders.advance');
        Route::post('/{order}/courier', 'courier')->whereNumber('order')->name('orders.courier');
        Route::post('/{order}/payment', 'payment')->whereNumber('order')->name('orders.payment');
        Route::post('/{order}/payment/not-found', 'paymentNotFound')->whereNumber('order')->name('orders.payment.missing');
        Route::post('/{order}/refund', 'refund')->whereNumber('order')->name('orders.refund');
        Route::get('/{order}/receipt', 'receipt')->whereNumber('order')->name('orders.receipt');
        Route::get('/{order}/invoice', 'invoice')->whereNumber('order')->name('orders.invoice');
        Route::post('/{order}/cancel', 'cancel')->whereNumber('order')->name('orders.cancel');
    });

    Route::controller(ProductsController::class)->prefix('products')->group(function () {
        Route::get('/', 'index')->name('products');
        Route::get('/new', 'form')->name('products.new');
        Route::post('/new', 'save')->name('products.create');
        Route::get('/refill', 'refillForm')->name('products.refill');
        Route::post('/refill', 'refill')->name('products.refill.save');
        Route::get('/prices', 'prices')->name('products.prices');
        Route::post('/prices', 'changePrices')->name('products.prices.save');
        Route::get('/{product}/edit', 'form')->whereNumber('product')->name('products.edit');
        Route::post('/{product}/edit', 'save')->whereNumber('product')->name('products.update');
        Route::post('/{product}/sizes', 'sizes')->whereNumber('product')->name('products.sizes');
        Route::post('/{product}/size', 'addSize')->whereNumber('product')->name('products.size');
        Route::post('/{product}/show', 'show')->whereNumber('product')->name('products.show');
    });

    Route::controller(OffersController::class)->prefix('offers')->group(function () {
        Route::get('/', 'index')->name('offers');
        Route::get('/new', 'create')->name('offers.create');
        Route::get('/preview', 'preview')->name('offers.preview');
        Route::post('/new', 'store')->name('offers.store');
        Route::post('/{offer}/stop', 'stop')->whereNumber('offer')->name('offers.stop');
        Route::post('/{offer}/restart', 'restart')->whereNumber('offer')->name('offers.restart');
        Route::post('/{offer}/until', 'moveEnd')->whereNumber('offer')->name('offers.until');
    });

    Route::controller(CouriersController::class)->prefix('couriers')->group(function () {
        Route::get('/', 'index')->name('couriers');
        Route::post('/', 'save')->name('couriers.save');
        Route::get('/areas', 'areas')->name('couriers.areas');
        Route::post('/areas', 'give')->name('couriers.give');
        Route::get('/fees', 'fees')->name('couriers.fees');
        Route::post('/fees', 'saveFees')->name('couriers.fees.save');
        Route::post('/{courier}', 'update')->whereNumber('courier')->name('couriers.update');
        Route::post('/{courier}/cash', 'settle')->whereNumber('courier')->name('couriers.settle');
    });

    Route::controller(MessagesController::class)->prefix('messages')->group(function () {
        Route::get('/', 'index')->name('messages');
        Route::post('/{message}/reply', 'reply')->whereNumber('message')->name('messages.reply');
        Route::post('/{message}/mark', 'mark')->whereNumber('message')->name('messages.mark');
    });

    Route::controller(SuppliersController::class)->prefix('suppliers')->group(function () {
        Route::get('/', 'index')->name('suppliers');
        Route::get('/list', 'list')->name('suppliers.list');
        Route::post('/list', 'save')->name('suppliers.save');
        Route::post('/list/{supplier}', 'save')->whereNumber('supplier')->name('suppliers.update');
        Route::post('/list/{supplier}/price', 'price')->whereNumber('supplier')->name('suppliers.price');
        Route::post('/list/{supplier}/prices', 'prices')->whereNumber('supplier')->name('suppliers.prices');
        Route::get('/order', 'create')->name('suppliers.create');
        Route::post('/order', 'store')->name('suppliers.store');
        Route::post('/{supply}/answer', 'answer')->whereNumber('supply')->name('suppliers.answer');
        Route::post('/{supply}/accept', 'accept')->whereNumber('supply')->name('suppliers.accept');
        Route::post('/{supply}/receive', 'receive')->whereNumber('supply')->name('suppliers.receive');
        Route::post('/{supply}/cancel', 'cancel')->whereNumber('supply')->name('suppliers.cancel');
    });

    // حساب المتجر على شام كاش: الرقم والباركود
    Route::controller(ShamCashController::class)->prefix('sham-cash')->group(function () {
        Route::get('/', 'show')->name('sham-cash');
        Route::post('/', 'save')->name('sham-cash.save');
    });

    Route::controller(BusinessController::class)->prefix('business')->group(function () {
        Route::get('/', 'index')->name('business');
        Route::get('/{account}/license', 'license')->whereNumber('account')->name('business.license');
        Route::post('/{account}/decide', 'decide')->whereNumber('account')->name('business.decide');
        Route::post('/{account}/discount', 'discount')->whereNumber('account')->name('business.discount');
        Route::get('/{account}/price', 'price')->whereNumber('account')->name('business.price');
    });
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
