<?php

namespace App\Services\Store\Contracts;

use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * الطلبات: إنشاء طلب من السلة، "طلباتي"، والإلغاء.
 * التحقق من الكميات والمخزون والأسعار يتم هنا (وليس في المتصفح).
 */
interface OrderService
{
    public const CANCELLED = 'cancelled';
    public const NOT_FOUND = 'not_found';
    public const NOT_CANCELLABLE = 'not_cancellable';

    /**
     * ينشئ طلباً للمستخدم. يرمي ValidationException برسائل عربية عند أي مشكلة
     * (منتج غير متوفر، كمية أكبر من المخزون...).
     *
     * @param array{items:list<array{product_variant_id:int, quantity:int}>, address_id?:?int, city_code?:?string,
     *              area?:?string, street_address?:?string, details?:?string, latitude?:?float, longitude?:?float,
     *              delivery_notes?:?string, payment_method?:?string, quote_id?:?int} $data بيانات تم التحقق من شكلها
     * @return array{id:int, total_items:int, total_price:float, payment_method:string, address:array, whatsapp_url:string,
     *               items:list<array{product_variant_id:int, name_ar:string, name_en:string, quantity:int, unit_price:float, subtotal:float}>}
     */
    public function place(User $user, array $data): array;

    /** طلبات المستخدم (الأحدث أولاً) بصيغة جاهزة للعرض */
    public function forUser(User $user, int $perPage = 10): LengthAwarePaginator;

    /** إلغاء طلب قيد المراجعة وإرجاع كمياته للمخزون */
    public function cancel(User $user, int $orderId): string;
}
