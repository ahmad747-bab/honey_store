<?php

namespace App\Services\Store\Contracts;

use App\Models\User;
use Illuminate\Http\UploadedFile;

/**
 * "حسابي": المعلومات الشخصية وكلمة المرور والعناوين.
 * كل العمليات مقيّدة بالمستخدم الممرَّر (لا وصول لبيانات حساب آخر).
 */
interface AccountService
{
    public const DELETED = 'deleted';
    public const NOT_FOUND = 'not_found';

    /**
     * @return array{firstName:string, lastName:string, fullName:string, email:string, phone:string, memberSince:?string,
     *               businessType:?string, businessName:?string, approvalStatus:?string,
     *               business:?array{referenceNumber:?string, hasLicense:bool, needsReply:bool, note:?string, unfinished:bool}, ordersCount:int, addressesCount:int}
     */
    public function summary(User $user): array;

    /**
     * حالة الحساب التجاري لعرضها في كل الصفحات (شريط الحالة وشارة الهيدر).
     * خفيفة عمداً: بلا عدّ للطلبات أو العناوين. null للزبون الفردي.
     * discountPercent = خصم هذا الحساب: نسبته الخاصة أو نسبة نوع نشاطه (حتى لو لم يُعتمد بعد، لعرضها كوعد).
     *
     * needsReply = المتجر طلب معلومة وينتظر رد صاحب الحساب، و note = رسالة المتجر (الطلب أو سبب الرفض).
     *
     * @return array{type:string, name:?string, status:string, discountPercent:int, needsReply:bool, unfinished:bool, note:?string}|null
     */
    public function businessStatus(User $user): ?array;

    /**
     * صاحب الحساب التجاري يكمّل ملفه أو يرد على المتجر، فيرجع الملف للمراجعة.
     * false إذا لم يكن له ملف تجاري، أو كان معتمداً.
     *
     * @param array{reference_number:string, business_name?:?string, message?:?string} $data
     */
    public function completeBusinessFile(User $user, array $data, ?UploadedFile $license): bool;

    /** @param array{first_name:string, last_name:string, phone:string} $data */
    public function updateProfile(User $user, array $data): void;

    /** false إذا كانت كلمة المرور الحالية غير صحيحة. بعد التغيير تخرج كل الأجهزة الأخرى من الموقع والتطبيق */
    public function changePassword(User $user, string $current, string $new): bool;

    /**
     * @return list<array{id:int, label:string, cityCode:?string, cityAr:string, cityEn:string, area:?string, street:string,
     *                    details:?string, lat:?float, lng:?float, isDefault:bool, ordersCount:int}>
     */
    public function addresses(User $user): array;

    /**
     * @param array{label:string, city_code:string, area:string, street_address:string, details?:?string,
     *              latitude?:?float, longitude?:?float, is_default:bool} $data
     */
    public function addAddress(User $user, array $data): void;

    /**
     * @param array{label:string, city_code:string, area:string, street_address:string, details?:?string,
     *              latitude?:?float, longitude?:?float, is_default:bool} $data
     */
    public function updateAddress(User $user, int $addressId, array $data): bool;

    public function setDefaultAddress(User $user, int $addressId): bool;

    /** DELETED | NOT_FOUND. عنوان عليه طلبات سابقة يختفي من القائمة ويبقى في سجل الطلبات */
    public function deleteAddress(User $user, int $addressId): string;
}
