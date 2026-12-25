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

    // أسماء أنواع الحساب التجاري كما تظهر في شريط الحالة وشارة الهيدر
    // توقيت المتجر لقراءة تواريخ العروض ("حتى 2027-01-31" = نهاية اليوم بتوقيت دمشق)
    'timezone' => env('STORE_TIMEZONE', 'Asia/Damascus'),

    // كلفة القطعة قبل أول توريد مسجّل = هذه النسبة من سعرها (تظهر كـ"كلفة تقديرية")
    'estimated_cost_ratio' => 0.70,

    // كمية "قرّب يخلص" في لوحة الإدارة
    'low_stock' => 5,

    'business_types' => [
        'pharmacist'     => ['ar' => 'صيدلي', 'en' => 'Pharmacist'],
        'merchant'       => ['ar' => 'تاجر', 'en' => 'Merchant'],
        'other_business' => ['ar' => 'نشاط تجاري', 'en' => 'Business'],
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

    /*
    | "خليتي" في التطبيق: كل طلب واصل = خلية، والقرص المكتمل = خصم على طلب واحد (للسعر العادي فقط).
    */
    'hive' => ['cells' => 6, 'percent' => 15],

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

    // لوحة الإدارة: كم ساعة يبقى الطلب في مرحلته قبل أن يُعتبر متأخراً
    'late_after_hours' => ['pending' => 3, 'confirmed' => 24, 'preparing' => 24, 'out_for_delivery' => 6],

    // المحافظات السورية (قائمة المدينة + مركز الخريطة؛ نفس رموز تطبيق HoneyFlow)
    'cities' => [
        'damascus'    => ['ar' => 'دمشق', 'en' => 'Damascus', 'lat' => 33.5138, 'lng' => 36.2765],
        'rif_dimashq' => ['ar' => 'ريف دمشق', 'en' => 'Rif Dimashq', 'lat' => 33.5707, 'lng' => 36.4039],
        'aleppo'      => ['ar' => 'حلب', 'en' => 'Aleppo', 'lat' => 36.2021, 'lng' => 37.1343],
        'homs'        => ['ar' => 'حمص', 'en' => 'Homs', 'lat' => 34.7324, 'lng' => 36.7137],
        'hama'        => ['ar' => 'حماة', 'en' => 'Hama', 'lat' => 35.1318, 'lng' => 36.7578],
        'latakia'     => ['ar' => 'اللاذقية', 'en' => 'Latakia', 'lat' => 35.5317, 'lng' => 35.79],
        'tartus'      => ['ar' => 'طرطوس', 'en' => 'Tartus', 'lat' => 34.889, 'lng' => 35.8866],
        'idlib'       => ['ar' => 'إدلب', 'en' => 'Idlib', 'lat' => 35.9306, 'lng' => 36.6339],
        'daraa'       => ['ar' => 'درعا', 'en' => 'Daraa', 'lat' => 32.6189, 'lng' => 36.1021],
        'as_suwayda'  => ['ar' => 'السويداء', 'en' => 'As-Suwayda', 'lat' => 32.709, 'lng' => 36.5695],
        'quneitra'    => ['ar' => 'القنيطرة', 'en' => 'Quneitra', 'lat' => 33.126, 'lng' => 35.8245],
        'deir_ez_zor' => ['ar' => 'دير الزور', 'en' => 'Deir ez-Zor', 'lat' => 35.3359, 'lng' => 40.1408],
        'raqqa'       => ['ar' => 'الرقة', 'en' => 'Raqqa', 'lat' => 35.9594, 'lng' => 39.0079],
        'hasakah'     => ['ar' => 'الحسكة', 'en' => 'Al-Hasakah', 'lat' => 36.5024, 'lng' => 40.7477],
    ],

];
