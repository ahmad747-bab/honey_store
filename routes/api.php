<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\OrderController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API تطبيق الموبايل (HoneyFlow) — كل الروابط تبدأ بـ /api
|--------------------------------------------------------------------------
| الدخول بالتوكن: Authorization: Bearer <token>
| اللغة: Accept-Language: ar | en
| التوثيق مع الأمثلة: docs/api-for-app.md
*/

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:api-login');

// المنتجات: الدخول اختياري (مع توكن صيدلي/تاجر تظهر أسعاره)
Route::get('/products', [CatalogController::class, 'products']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:orders');
});
