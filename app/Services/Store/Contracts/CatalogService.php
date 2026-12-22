<?php

namespace App\Services\Store\Contracts;

use App\Models\User;

/**
 * مصدر المنتجات والأسعار للموقع.
 *
 * التطبيق الحالي: قاعدة البيانات المحلية (Database\DatabaseCatalogService).
 * بعد الربط مع تطبيق HoneyFlow: تطبيق آخر يقرأ من الـ API ويُرجع نفس الأشكال.
 * الواجهات (Blade/Alpine) والشات بوت تعتمد على هذه الأشكال فقط.
 */
interface CatalogService
{
    /** معرّفات الفئات (slug) كما يعرفها الموقع */
    public const HONEY = 'honey';
    public const HIVE_PRODUCTS = 'hive-products';

    /**
     * منتجات فئة للعرض، بسعر هذا المستخدم (يشمل خصم الحساب التجاري المعتمد).
     *
     * @return list<array{
     *   id:int, slug:string, nameAr:string, nameEn:string, image:?string, detailImage:?string,
     *   benefitsAr:array, benefitsEn:array, specsAr:array, specsEn:array,
     *   variants:list<array{id:int, labelAr:string, labelEn:string, price:float, basePrice:float, stock:int, status:string, image:?string}>
     * }>
     */
    public function productsFor(string $categorySlug, ?User $user = null): array;

    /**
     * العرض السرّي المخبّى بالخلية (صفحة العروض): منتج بنفس شكل productsFor وبسعره بعد الكشف،
     * أو null إذا لا يوجد أو لا يفيد هذا المستخدم (سعره التجاري أفضل).
     *
     * @return ?array{offerId:int, revealed:bool, category:string, product:array}
     */
    public function secretOffer(?User $user = null): ?array;

    /** كشف العرض السرّي لهذا الزبون: من الآن يُحسب سعره في كل الموقع وفي الطلب */
    public function revealSecretOffer(int $offerId): void;

    /** @return array{honey:int, hive:int} عدد المنتجات المعروضة في كل فئة */
    public function categoryCounts(): array;

    /**
     * كل المنتجات المعروضة بأسعار الأفراد — للشات بوت.
     *
     * @return list<array{
     *   isHoney:bool, categoryNameAr:string, nameAr:string, nameEn:string,
     *   benefitsAr:array, specsAr:array,
     *   variants:list<array{labelAr:string, grams:?int, basePrice:float, status:string}>
     * }>
     */
    public function publicCatalog(): array;
}
