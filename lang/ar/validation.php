<?php

/*
 * رسائل التحقق الافتراضية بالعربية (للقواعد التي لا تملك رسالة مخصصة في الكونترولر).
 * الرسائل الإنجليزية تأتي من Laravel نفسه (lang/en الافتراضي).
 */
return [
    'required'         => 'حقل :attribute مطلوب.',
    'required_with'    => 'حقل :attribute مطلوب.',
    'required_without' => 'حقل :attribute مطلوب.',
    'required_if'      => 'حقل :attribute مطلوب.',
    'string'           => 'حقل :attribute يجب أن يكون نصاً.',
    'email'            => 'صيغة :attribute غير صحيحة.',
    'integer'          => 'حقل :attribute يجب أن يكون رقماً صحيحاً.',
    'numeric'          => 'حقل :attribute يجب أن يكون رقماً.',
    'boolean'          => 'قيمة :attribute غير صالحة.',
    'array'            => 'حقل :attribute غير صالح.',
    'in'               => 'القيمة المختارة في :attribute غير صالحة.',
    'confirmed'        => 'تأكيد :attribute غير متطابق.',
    'different'        => 'حقل :attribute يجب أن يختلف عن :other.',
    'regex'            => 'صيغة :attribute غير صحيحة.',
    'between'          => ['numeric' => 'قيمة :attribute يجب أن تكون بين :min و :max.'],
    'min'              => [
        'numeric' => 'قيمة :attribute يجب ألا تقل عن :min.',
        'string'  => 'حقل :attribute يجب ألا يقل عن :min أحرف.',
        'array'   => 'حقل :attribute يجب أن يحتوي :min عنصراً على الأقل.',
    ],
    'max'              => [
        'numeric' => 'قيمة :attribute يجب ألا تزيد عن :max.',
        'string'  => 'حقل :attribute يجب ألا يزيد عن :max حرفاً.',
        'array'   => 'حقل :attribute يجب ألا يحتوي أكثر من :max عنصراً.',
    ],

    'attributes' => [
        'email'                 => 'البريد الإلكتروني',
        'password'              => 'كلمة المرور',
        'current_password'      => 'كلمة المرور الحالية',
        'first_name'            => 'الاسم الأول',
        'last_name'             => 'الاسم الأخير',
        'phone'                 => 'رقم الهاتف',
        'label'                 => 'اسم العنوان',
        'city_code'             => 'المحافظة',
        'area'                  => 'المنطقة',
        'street_address'        => 'الشارع والعنوان',
        'details'               => 'التفاصيل',
        'delivery_notes'        => 'ملاحظة المندوب',
        'business_name'         => 'اسم النشاط',
        'code'                  => 'رمز التحقق',
        'message'               => 'الرسالة',
        'items'                 => 'السلة',
        'address_area'          => 'المنطقة',
        'address_street_address'=> 'الشارع والعنوان',
    ],
];
