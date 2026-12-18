<?php

return [

    /*
    |--------------------------------------------------------------------------
    | خصومات الحسابات التجارية
    |--------------------------------------------------------------------------
    |
    | نسبة الخصم على السعر الأساسي للحسابات التجارية **المعتمدة فقط**
    | (approval_status = approved)، وتُستخدم فقط عندما لا يوجد سعر مخصص
    | للمنتج في جدول tier_prices.
    |
    */

    'business_discounts' => [
        'pharmacist'     => 0.10,
        'merchant'       => 0.15,
        'other_business' => 0.15,
    ],

    /*
    |--------------------------------------------------------------------------
    | طرق الدفع المعروضة للزبون عند إتمام الطلب
    |--------------------------------------------------------------------------
    |
    | المفتاح = القيمة المخزنة في orders.payment_method (ضمن قيد CHECK في القاعدة).
    |
    */

    'payment_methods' => [
        'cash_on_delivery' => ['ar' => 'الدفع عند الاستلام', 'en' => 'Cash on delivery'],
        'sham_cash'        => ['ar' => 'شام كاش', 'en' => 'Sham Cash'],
    ],

    'currency' => ['ar' => 'ليرة جديدة', 'en' => 'new SYP'],

    /*
    | مصدر البيانات لطبقة الخدمات (App\Services\Store\Contracts):
    | database = قاعدة البيانات المحلية. بعد الربط مع تطبيق HoneyFlow يُضاف honeyflow_api.
    */
    'backend' => env('STORE_BACKEND', 'database'),

    /*
    |--------------------------------------------------------------------------
    | رموز التحقق (تأكيد البريد + نسيت كلمة المرور)
    |--------------------------------------------------------------------------
    |
    | نفس أسلوب API تطبيق HoneyFlow: رمز من 6 أرقام صالح 5 دقائق.
    | enabled = false: الصفحات موجودة لكن روابطها مخفية ولا يُفرض التحقق بعد التسجيل
    |                  (تُفعَّل بعد الربط مع الـ API أو بعد ضبط إرسال الإيميل).
    | show_dev_code: يعرض الرمز على الشاشة بدل الإيميل — للتجربة المحلية فقط.
    |
    */

    'auth_codes' => [
        'enabled'        => (bool) env('STORE_AUTH_CODES', false),
        'show_dev_code'  => env('APP_ENV', 'production') === 'local',
        'ttl_minutes'    => 5,
        'max_attempts'   => 5,
        'resend_seconds' => 60,
    ],

    // حالات الطلب كما في قيد orders_order_status_check
    'order_statuses' => [
        'pending'          => ['ar' => 'قيد المراجعة', 'en' => 'Under review', 'step' => 1],
        'confirmed'        => ['ar' => 'مؤكَّد', 'en' => 'Confirmed', 'step' => 2],
        'preparing'        => ['ar' => 'قيد التجهيز', 'en' => 'Preparing', 'step' => 3],
        'out_for_delivery' => ['ar' => 'في الطريق إليك', 'en' => 'Out for delivery', 'step' => 4],
        'delivered'        => ['ar' => 'تم التوصيل', 'en' => 'Delivered', 'step' => 5],
        'cancelled'        => ['ar' => 'ملغى', 'en' => 'Cancelled', 'step' => 0],
    ],

    // المحافظات السورية (اقتراحات لحقل المدينة؛ نفس قائمة تطبيق HoneyFlow)
    'cities' => [
        'damascus'    => ['ar' => 'دمشق', 'en' => 'Damascus'],
        'rif_dimashq' => ['ar' => 'ريف دمشق', 'en' => 'Rif Dimashq'],
        'aleppo'      => ['ar' => 'حلب', 'en' => 'Aleppo'],
        'homs'        => ['ar' => 'حمص', 'en' => 'Homs'],
        'hama'        => ['ar' => 'حماة', 'en' => 'Hama'],
        'latakia'     => ['ar' => 'اللاذقية', 'en' => 'Latakia'],
        'tartus'      => ['ar' => 'طرطوس', 'en' => 'Tartus'],
        'idlib'       => ['ar' => 'إدلب', 'en' => 'Idlib'],
        'daraa'       => ['ar' => 'درعا', 'en' => 'Daraa'],
        'as_suwayda'  => ['ar' => 'السويداء', 'en' => 'As-Suwayda'],
        'quneitra'    => ['ar' => 'القنيطرة', 'en' => 'Quneitra'],
        'deir_ez_zor' => ['ar' => 'دير الزور', 'en' => 'Deir ez-Zor'],
        'raqqa'       => ['ar' => 'الرقة', 'en' => 'Raqqa'],
        'hasakah'     => ['ar' => 'الحسكة', 'en' => 'Al-Hasakah'],
    ],

];
