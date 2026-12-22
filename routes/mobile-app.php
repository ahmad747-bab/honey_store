<?php

use App\Http\Controllers\MobileApp\AccountController;
use App\Http\Controllers\MobileApp\CatalogController;
use App\Http\Controllers\MobileApp\ExtrasController;
use App\Http\Controllers\MobileApp\ShopController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| تطبيق HoneyFlow (حامد) — كل الروابط تبدأ بـ /app/api
|--------------------------------------------------------------------------
| نفس روابط وشكل بيانات سيرفر التطبيق الأصلي (lib/api-spec/openapi.yaml)، لكن من بيانات الموقع.
| في التطبيق: EXPO_PUBLIC_API_URL = <رابط الموقع>/app
| المربوط: الدخول وإنشاء حساب زبون، المنتجات، السلة والطلب، طلباتي والتتبع. الباقي يرجع ENDPOINT_NOT_FOUND.
*/

Route::post('/auth/login', [AccountController::class, 'login'])->middleware('throttle:api-login');
Route::middleware('throttle:20,1')->group(function () {
    Route::post('/auth/register', [AccountController::class, 'register']);
    Route::post('/auth/verification/resend', [AccountController::class, 'resendCode']);
    Route::post('/auth/verification/verify', [AccountController::class, 'verifyCode']);
});

Route::get('/categories', [CatalogController::class, 'categories']);
Route::get('/filter-options', [CatalogController::class, 'filterOptions']);
Route::get('/products', [CatalogController::class, 'index']);
Route::get('/products/{slug}', [CatalogController::class, 'show']);
Route::get('/product-families/{slug}', [CatalogController::class, 'family']);
Route::post('/cart/preview', [ShopController::class, 'preview']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AccountController::class, 'me']);
    Route::post('/auth/logout', [AccountController::class, 'logout']);
    Route::get('/account', [AccountController::class, 'account']);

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
    Route::get('/orders', [ShopController::class, 'orders']);
    Route::post('/orders', [ShopController::class, 'placeOrder'])->middleware('throttle:orders');
    Route::get('/orders/{orderId}', [ShopController::class, 'order']);
    Route::post('/orders/{orderId}/cancel', [ShopController::class, 'cancelOrder']);
    Route::get('/orders/{orderId}/tracking', [ShopController::class, 'tracking']);

    Route::get('/wishlist', [ExtrasController::class, 'wishlist']);
    Route::post('/wishlist/items', [ExtrasController::class, 'wish']);
    Route::delete('/wishlist/items', [ExtrasController::class, 'unwish']);
    Route::get('/account/notifications', [ExtrasController::class, 'notifications']);
    Route::post('/account/notifications/read-all', [ExtrasController::class, 'done']);
    Route::get('/search/recent', [ExtrasController::class, 'recentSearches']);
    Route::post('/search/recent', [ExtrasController::class, 'saveRecentSearch']);
    Route::delete('/search/recent', [ExtrasController::class, 'done']);
});

Route::any('/{any}', [ExtrasController::class, 'notLinked'])->where('any', '.*');
