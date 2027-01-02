<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use App\Services\AuthCodeService;
use App\Services\Store\Contracts\AccountService;
use App\Services\Store\Contracts\AuthService;
use App\Services\Store\Contracts\CatalogService;
use App\Services\Store\Contracts\OrderService;
use App\Services\Store\Contracts\VerificationCodes;
use App\Services\Store\Database\DatabaseAccountService;
use App\Services\Store\Database\DatabaseAuthService;
use App\Services\Store\Database\DatabaseCatalogService;
use App\Services\Store\Database\DatabaseOrderService;
use Tests\TestCase;

/**
 * طبقة الخدمات: الكونترولرات تعتمد على الواجهات فقط، والتطبيق يُختار من STORE_BACKEND.
 * هذا ما يجعل الربط مع API تطبيق HoneyFlow تبديلاً في مكان واحد.
 */
class ServiceLayerTest extends TestCase
{
    public function test_contracts_resolve_to_database_implementations(): void
    {
        $this->assertInstanceOf(DatabaseCatalogService::class, app(CatalogService::class));
        $this->assertInstanceOf(DatabaseOrderService::class, app(OrderService::class));
        $this->assertInstanceOf(DatabaseAccountService::class, app(AccountService::class));
        $this->assertInstanceOf(DatabaseAuthService::class, app(AuthService::class));
        $this->assertInstanceOf(AuthCodeService::class, app(VerificationCodes::class));
    }

    public function test_unknown_backend_fails_loudly(): void
    {
        config(['store.backend' => 'something_else']);

        $this->expectException(\InvalidArgumentException::class);
        (new AppServiceProvider($this->app))->register();
    }

    public function test_store_controllers_do_not_touch_models_directly(): void
    {
        foreach (['StoreController', 'OrderController', 'AccountController', 'AuthTierController', 'AuthCodeController', 'ChatbotController', 'Admin/HomeController', 'Admin/OrdersController', 'Admin/BusinessController', 'Admin/ProductsController', 'Admin/SuppliersController', 'Admin/OffersController', 'Admin/CouriersController', 'Admin/MessagesController', 'Admin/LiveController'] as $controller) {
            $source = file_get_contents(app_path("Http/Controllers/{$controller}.php"));
            $this->assertStringNotContainsString('use App\\Models\\', $source, "{$controller} يجب أن يعتمد على طبقة الخدمات فقط");
        }
    }
}
