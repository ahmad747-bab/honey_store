<?php

use App\Http\Controllers\MobileApp\AccountController;
use App\Http\Controllers\MobileApp\AdminController;
use App\Http\Controllers\MobileApp\AssistantController;
use App\Http\Controllers\MobileApp\BusinessController;
use App\Http\Controllers\MobileApp\CatalogController;
use App\Http\Controllers\MobileApp\CourierController;
use App\Http\Controllers\MobileApp\DeviceController;
use App\Http\Controllers\MobileApp\ExtrasController;
use App\Http\Controllers\MobileApp\NotificationController;
use App\Http\Controllers\MobileApp\PerksController;
use App\Http\Controllers\MobileApp\ShopController;
use App\Http\Controllers\MobileApp\SupportController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| تطبيق HoneyFlow (حامد) — كل الروابط تبدأ بـ /app/api
|--------------------------------------------------------------------------
| نفس روابط وشكل بيانات سيرفر التطبيق الأصلي (lib/api-spec/openapi.yaml)، لكن من بيانات الموقع.
| في التطبيق: EXPO_PUBLIC_API_URL = <رابط الموقع>/app
| المربوط: كل شاشات الزبون والمندوب، وقسم الأدمن (المهام اليومية، والباقي من لوحة الموقع). طلبات عروض الأسعار غير مستعملة: ترجع ENDPOINT_NOT_FOUND.
*/

Route::post('/auth/login', [AccountController::class, 'login'])->middleware('throttle:api-login');
Route::middleware('throttle:20,1')->group(function () {
    Route::post('/auth/register', [AccountController::class, 'register']);
    Route::post('/auth/verification/resend', [AccountController::class, 'resendCode']);
    Route::post('/auth/verification/verify', [AccountController::class, 'verifyCode']);
    Route::post('/auth/password-reset/request', [AccountController::class, 'requestPasswordReset']);
    Route::post('/auth/password-reset/complete', [AccountController::class, 'completePasswordReset']);
});

// العرض الملكي بهزّ الموبايل، ومفتاح الإشعارات، والدخول بالبصمة
Route::get('/royal-offer', [PerksController::class, 'royal']);
Route::post('/royal-offer/reveal', [PerksController::class, 'reveal'])->middleware('throttle:20,1');
Route::get('/devices/push-key', [DeviceController::class, 'pushKey']);
Route::post('/auth/quick-login', [DeviceController::class, 'quickLogin'])->middleware('throttle:20,1');

Route::get('/categories', [CatalogController::class, 'categories']);
Route::get('/filter-options', [CatalogController::class, 'filterOptions']);
Route::get('/products', [CatalogController::class, 'index']);
Route::get('/products/{slug}', [CatalogController::class, 'show']);
Route::get('/product-families/{slug}', [CatalogController::class, 'family']);
Route::post('/cart/preview', [ShopController::class, 'preview']);
Route::get('/support/contact-channels', [SupportController::class, 'channels']);
Route::post('/support/messages', [SupportController::class, 'store'])->middleware('throttle:10,1');
// 🐝 مساعد المتجر داخل التطبيق: نفس ChatAssistant، والزائر يقدر يسأل بدون حساب
Route::post('/assistant/message', [AssistantController::class, 'message'])->middleware('throttle:40,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AccountController::class, 'me']);
    Route::post('/auth/logout', [AccountController::class, 'logout']);
    Route::post('/auth/password/change', [AccountController::class, 'changePassword'])->middleware('throttle:10,1');
    Route::post('/auth/quick-login/enable', [DeviceController::class, 'enableQuickLogin']);
    Route::post('/auth/quick-login/disable', [DeviceController::class, 'disableQuickLogin']);
    Route::post('/devices', [DeviceController::class, 'register']);
    Route::post('/devices/forget', [DeviceController::class, 'forget']);

    Route::get('/hive', [PerksController::class, 'hive']);
    Route::get('/jars', [PerksController::class, 'jars']);
    Route::post('/jars', [PerksController::class, 'addJar']);
    Route::patch('/jars/{jarId}', [PerksController::class, 'updateJar']);
    Route::delete('/jars/{jarId}', [PerksController::class, 'removeJar']);

    Route::get('/account', [AccountController::class, 'account']);
    Route::patch('/account', [AccountController::class, 'updateAccount']);
    Route::get('/account/professional-application', [BusinessController::class, 'application']);
    Route::post('/account/professional-application', [BusinessController::class, 'submit']);
    Route::get('/account/pharmacist-license', [BusinessController::class, 'license']);
    Route::post('/account/pharmacist-license', [BusinessController::class, 'uploadLicense']);

    Route::get('/addresses', [AccountController::class, 'addresses']);
    Route::post('/addresses', [AccountController::class, 'storeAddress']);
    Route::patch('/addresses/{addressId}', [AccountController::class, 'updateAddress']);
    Route::delete('/addresses/{addressId}', [AccountController::class, 'deleteAddress']);

    Route::get('/cart', [ShopController::class, 'cart']);
    Route::post('/cart/items', [ShopController::class, 'addItem']);
    Route::patch('/cart/items', [ShopController::class, 'updateItem']);
    Route::delete('/cart/items', [ShopController::class, 'removeItem']);
    Route::post('/cart/merge', [ShopController::class, 'merge']);

    Route::get('/checkout', [ShopController::class, 'checkout']);
    Route::get('/orders', [ShopController::class, 'orders'])->middleware('unpaid');
    Route::post('/orders', [ShopController::class, 'placeOrder'])->middleware('throttle:orders');
    Route::get('/orders/{orderId}', [ShopController::class, 'order'])->middleware('unpaid');
    Route::post('/orders/{orderId}/cancel', [ShopController::class, 'cancelOrder']);
    Route::post('/orders/{orderId}/payment', [ShopController::class, 'sendTransfer'])->middleware('throttle:20,1,transfers');
    Route::get('/orders/{orderId}/tracking', [ShopController::class, 'tracking']);

    Route::get('/wishlist', [ExtrasController::class, 'wishlist']);
    Route::post('/wishlist/items', [ExtrasController::class, 'wish']);
    Route::delete('/wishlist/items', [ExtrasController::class, 'unwish']);
    Route::get('/account/notifications', [NotificationController::class, 'index']);
    Route::post('/account/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::patch('/account/notifications/{notificationId}', [NotificationController::class, 'read']);
    Route::delete('/account/notifications/{notificationId}', [NotificationController::class, 'destroy']);

    Route::prefix('delivery')->controller(CourierController::class)->group(function () {
        Route::get('/assignments', 'assignments');
        Route::get('/orders/{orderId}', 'order');
        Route::get('/history', 'history');
        Route::patch('/assignments/{assignmentId}/status', 'status');
        Route::post('/assignments/{assignmentId}/tracking/start', 'start');
        Route::post('/assignments/{assignmentId}/tracking/end', 'end');
        Route::post('/assignments/{assignmentId}/location', 'location');
    });

    // قسم الأدمن: لحساب الأدمن فقط
    Route::prefix('admin')->middleware(['admin', 'unpaid'])->controller(AdminController::class)->whereNumber('id')->group(function () {
        Route::get('/home', 'home');
        Route::get('/orders', 'orders');
        Route::get('/orders/waiting', 'waiting');
        Route::post('/orders/prepare-all', 'prepareAll');
        Route::get('/orders/{id}', 'order');
        Route::post('/orders/{id}/advance', 'advance');
        Route::post('/orders/{id}/courier', 'courier');
        Route::post('/orders/{id}/payment', 'payment');
        Route::post('/orders/{id}/payment/not-found', 'paymentNotFound');
        Route::post('/orders/{id}/refund', 'refund');
        Route::post('/orders/{id}/cancel', 'cancel');
        Route::get('/business', 'businesses');
        Route::get('/business/{id}', 'business');
        Route::post('/business/{id}/decide', 'decide');
        Route::get('/products', 'products');
        Route::get('/products/{id}', 'product');
        Route::post('/products/{id}/sizes', 'sizes');
        Route::post('/products/{id}/show', 'show');
        Route::get('/offers', 'offers');
        Route::get('/offers/{id}', 'offer');
        Route::post('/offers/{id}/stop', 'stopOffer');
        Route::post('/offers/{id}/restart', 'restartOffer');
        Route::get('/messages', 'messages');
        Route::get('/messages/{id}', 'message');
        Route::post('/messages/{id}/reply', 'reply');
        Route::post('/messages/{id}/mark', 'mark');
    });

    Route::get('/search/recent', [ExtrasController::class, 'recentSearches']);
    Route::post('/search/recent', [ExtrasController::class, 'saveRecentSearch']);
    Route::delete('/search/recent', [ExtrasController::class, 'clearRecentSearches']);
    Route::delete('/search/recent/{id}', [ExtrasController::class, 'forgetRecentSearch']);
});

Route::get('/admin/license/{id}', [AdminController::class, 'license'])->whereNumber('id')->middleware('signed')->name('app.admin.license');
Route::get('/admin/receipt/{id}', [AdminController::class, 'receipt'])->whereNumber('id')->middleware('signed')->name('app.admin.receipt');

Route::any('/{any}', [ExtrasController::class, 'notLinked'])->where('any', '.*');
