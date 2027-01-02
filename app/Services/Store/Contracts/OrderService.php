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
    public const STATUS_UPDATED = 'status_updated';
    public const STATUS_LOCKED = 'status_locked';     // الطلب مُسلَّم أو ملغى: حالته نهائية
    public const STATUS_INVALID = 'status_invalid';

    /**
     * ينشئ طلباً للمستخدم. يرمي ValidationException برسائل عربية عند أي مشكلة
     * (منتج غير متوفر، كمية أكبر من المخزون، أو limit: قطع أكثر من حد الزبون العادي).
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

    /** طلب واحد لهذا المستخدم بنفس شكل forUser، أو null */
    public function find(User $user, int $orderId): ?array;

    /** آخر الطلبات بنفس الشكل بلا صفحات */
    public function recent(User $user, int $limit): array;

    /** إلغاء طلب قيد المراجعة وإرجاع كمياته للمخزون. إن كان مدفوعاً يبقى مبلغه ديناً للزبون حتى يعيده المتجر */
    public function cancel(User $user, int $orderId): string;

    /** يلغي طلبات شام كاش التي لم يصل تحويلها ضمن المهلة (store.order_limits)، فترجع كمياتها للمخزون. @return int عددها */
    public function cancelUnpaid(): int;

    /**
     * تغيير حالة طلب من جهة المتجر (أمر التيرمنال الآن، ولوحة الإدارة لاحقاً).
     * يسجّل الوقت في التتبع ويحدّث التوصيل والدفع بما يناسب؛ الإلغاء يعيد الكميات للمخزون.
     * الطلب المُسلَّم أو الملغى لا تتغير حالته.
     */
    public function setStatus(int $orderId, string $status, ?string $note = null): string;
}
