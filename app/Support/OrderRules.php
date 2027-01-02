<?php

namespace App\Support;

use Illuminate\Validation\Rule;

/**
 * قواعد التحقق من طلب جديد — مشتركة بين سلة الموقع و API التطبيق،
 * حتى لا يُقبل طلب في مكان ويُرفض في الآخر.
 */
final class OrderRules
{
    public static function rules(): array
    {
        return array_merge([
            // إما عنوان محفوظ للمستخدم، أو عنوان جديد (محافظة + منطقة + شارع، والخريطة اختيارية)
            'address_id'                 => ['nullable', 'integer'],
            'delivery_notes'             => ['nullable', 'string', 'max:300'],
            'quote_id'                   => ['nullable', 'integer'],
            // المجموع الذي رآه الزبون (مع التوصيل): إذا تغيّر نسأله قبل أن نحفظ الطلب
            'expected_total'             => ['nullable', 'numeric', 'min:0'],
            // رقم خاص بهذه المحاولة: إذا علّق النت وأُرسل الطلب نفسه مرة ثانية يرجع الأول
            'request_key'                => ['nullable', 'string', 'max:100'],
            'payment_method'             => ['nullable', 'string', Rule::in(array_keys(config('store.payment_methods')))],
            'items'                      => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_variant_id' => ['required', 'integer'],
            'items.*.quantity'           => ['required', 'integer', 'min:1', 'max:1000'],
        ], AddressRules::rules('', 'required_without:address_id'));
    }

    public static function messages(): array
    {
        return array_merge([
            'payment_method.in' => __('طريقة الدفع غير مدعومة.'),
            'items.required'    => __('السلة فارغة.'),
        ], AddressRules::messages());
    }
}
