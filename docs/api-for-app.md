# API الموقع لتطبيق HoneyFlow

ربط التطبيق بسيرفر الموقع (Laravel) لعرض المشروع. السيرفر هو اللي بيحسب الأسعار والعروض والمخزون، والتطبيق بيعرض اللي بيرجع بس.

## الأساسيات

**الرابط الأساسي:** `https://chuck-rind-golf.ngrok-free.dev/api`
(لابتوب حمزة عن طريق ngrok، وبيشتغل بس لما السيرفر والنفق مفتوحين.)

**ترويسات لازم تنبعت مع كل طلب:**

| الترويسة | القيمة | ليش |
|---|---|---|
| `ngrok-skip-browser-warning` | `1` | بدونها ngrok بيرجّع صفحة تحذير HTML بدل البيانات |
| `Accept` | `application/json` | الأخطاء بترجع JSON |
| `Accept-Language` | `ar` أو `en` | لغة الرسائل والأخطاء. **ابعتها صراحة**، لأنه بعض الأجهزة بتبعت لغة الجهاز لحالها |
| `Authorization` | `Bearer <token>` | بعد تسجيل الدخول، للروابط اللي بدها حساب |
| `Content-Type` | `application/json` | مع POST |

**الأخطاء:** كلها JSON وفيها `message` جاهزة للعرض:

| الكود | المعنى |
|---|---|
| `401` | بدون توكن، أو كلمة السر غلط |
| `403` | الحساب موقوف |
| `422` | بيانات ناقصة أو غلط. فيها `errors` لكل حقل، مثل `{"errors": {"area": ["..."]}}` |
| `429` | محاولات كتير، استنى دقيقة |

---

## 1) تسجيل الدخول: `POST /login`

```json
{ "email": "user@example.com", "password": "********", "device_name": "android" }
```

**الرد (200):**
```json
{
  "message": "تم تسجيل الدخول بنجاح.",
  "token": "3|xYz...",
  "tokenType": "Bearer",
  "user": {
    "id": 90,
    "firstName": "صيدلية",
    "lastName": "الشفاء",
    "fullName": "صيدلية الشفاء",
    "email": "user@example.com",
    "phone": "0912345678",
    "emailVerified": true,
    "business": { "type": "pharmacist", "name": "صيدلية الشفاء", "status": "approved", "discountPercent": 10 },
    "ordersCount": 0
  }
}
```

- احفظ `token` (مثلاً بـ AsyncStorage) وابعته بترويسة `Authorization` مع كل طلب بعدها.
- `business` بتكون `null` للزبون العادي. للصيدلي والتاجر `status` قيمتها `pending` أو `approved` أو `rejected`، وما في حسم إلا إذا كانت `approved`.

## 2) معلوماتي وعناويني: `GET /me` (بدها توكن)

```json
{
  "user": { "...": "نفس شكل user فوق" },
  "addresses": [
    {
      "id": 12, "label": "المنزل", "cityCode": "damascus", "cityAr": "دمشق", "cityEn": "Damascus",
      "area": "المزة", "street": "شارع الجلاء، بناء 7", "details": "الطابق 3",
      "lat": 33.5, "lng": 36.25, "isDefault": true, "ordersCount": 2
    }
  ]
}
```

استعمل العناوين لاختيار عنوان وقت الطلب: ابعت `address_id` بدل ما تكتب العنوان من جديد.

## 3) المنتجات: `GET /products?category=all|honey|hive-products`

التوكن **اختياري**. بدونه بترجع أسعار الزبون العادي، ومع توكن صيدلي أو تاجر معتمد بترجع أسعاره التجارية.

```json
{
  "currency": { "ar": "ليرة جديدة", "en": "new SYP" },
  "products": [
    {
      "category": "honey",
      "id": 16,
      "slug": "thorn-honey",
      "nameAr": "عسل الأشواك",
      "nameEn": "Thorn Honey",
      "image": "https://.../images/honey_1_1.jpg",
      "detailImage": "https://.../images/honey_1_2.jpg",
      "benefitsAr": [{ "label": "دعم الجهاز الهضمي", "text": "يهدئ القولون العصبي وقرحة المعدة." }],
      "benefitsEn": [{ "label": "Digestive Support", "text": "Soothes irritable bowel and stomach ulcers." }],
      "specsAr": [{ "label": "اللون", "text": "العنبي الفاتح إلى الذهبي." }],
      "specsEn": [{ "label": "Color", "text": "Light amber to golden." }],
      "variants": [
        {
          "id": 18,
          "labelAr": "٥٠٠ غرام",
          "labelEn": "500 g",
          "price": 720,
          "basePrice": 900,
          "priceSource": "offer",
          "offer": {
            "percent": 20, "titleAr": "عروض الشتاء", "titleEn": "Winter offers",
            "endsAt": "2026-12-25T20:59:59+00:00", "daysLeft": 6,
            "endsAr": "ينتهي خلال 6 أيام", "endsEn": "Ends in 6 days"
          },
          "stock": 97,
          "status": "available",
          "image": "https://.../images/honey_1_3.jpg"
        }
      ],
      "offer": {
        "maxPercent": 20, "allSizes": true,
        "sizesAr": ["٣٠ غرام", "٢٥٠ غرام", "٥٠٠ غرام", "١٠٠٠ غرام (كيلو)"], "sizesEn": ["30 g", "250 g", "500 g", "1000 g"],
        "titleAr": "عروض الشتاء", "titleEn": "Winter offers", "daysLeft": 6,
        "endsAr": "ينتهي خلال 6 أيام", "endsEn": "Ends in 6 days"
      }
    }
  ]
}
```

**كل منتج واحد وتحته أحجام (`variants`)**، وكل حجم إله `id` خاص فيه، وهاد اللي بينبعت وقت الطلب.

**الأسعار:**
- اعرض `price`.
- إذا `price < basePrice`، اعرض `basePrice` مشطوب.
- `priceSource` قيمتها:
  - `base`: سعر عادي.
  - `business`: سعر الصيدلي أو التاجر.
  - `offer`: عرض.

العروض والحسم التجاري ما بيتجمعوا، والسيرفر بيختار الأفضل.

**الحالة (`status`):**
- `available`: متوفر.
- `out_of_stock`: نفد.
- `unavailable`: مو معروض.

ما تسمح بكمية أكبر من `stock`.

**`offer` على مستوى المنتج:** شارة «عرض» على البطاقة من برا. بتكون `null` إذا ما في عرض بيفيد هالمستخدم.

**الصور:** روابط كاملة، بتنفتح مباشرة (مع ترويسة ngrok).

## 4) طلب جديد: `POST /orders` (بدها توكن)

**بعنوان محفوظ:**
```json
{
  "address_id": 12,
  "delivery_notes": "اتصل قبل الوصول",
  "items": [
    { "product_variant_id": 18, "quantity": 2 },
    { "product_variant_id": 21, "quantity": 1 }
  ]
}
```

**بعنوان جديد** (بينحفظ بحساب الزبون لحاله):
```json
{
  "city_code": "damascus",
  "area": "المزة",
  "street_address": "شارع الجلاء، بناء 7",
  "details": "الطابق 3، مقابل الصيدلية",
  "latitude": 33.5156,
  "longitude": 36.2844,
  "delivery_notes": "اتصل قبل الوصول",
  "items": [{ "product_variant_id": 18, "quantity": 2 }]
}
```

**الحقول:**
- `city_code`: واحدة من المحافظات الـ 14، بنفس الرموز اللي عندك: `damascus`، `rif_dimashq`، `aleppo`، `homs`، `hama`، `latakia`، `tartus`، `idlib`، `daraa`، `as_suwayda`، `quneitra`، `deir_ez_zor`، `raqqa`، `hasakah`.
- `latitude` و`longitude`: اختياريين، بس إذا انبعتوا لازم ينبعتوا سوا وجوّا سوريا.
- `payment_method`: اختياري، والافتراضي `cash_on_delivery`.

**الرد (201):**
```json
{
  "order": {
    "id": 56,
    "total_items": 2,
    "total_price": 1440,
    "payment_method": "cash_on_delivery",
    "address": { "id": 12, "cityAr": "دمشق", "area": "المزة", "...": "..." },
    "items": [
      { "product_variant_id": 18, "name_ar": "عسل الأشواك", "name_en": "Thorn Honey", "quantity": 2, "unit_price": 720, "subtotal": 1440 }
    ],
    "whatsapp_url": "https://wa.me/..."
  }
}
```

السعر النهائي من السيرفر، وممكن يختلف عن المعروض إذا تغيّر السعر أو العرض. إذا الكمية مو متوفرة بيرجع `422` مع رسالة واضحة باسم المنتج.

## 5) طلباتي: `GET /orders?per_page=10&page=1` (بدها توكن)

```json
{
  "orders": [
    {
      "id": 56,
      "status": "out_for_delivery",
      "createdAt": "2026-12-19T20:29:52.000000Z",
      "totalItems": 2,
      "totalPrice": 1440,
      "paymentMethod": "cash_on_delivery",
      "paymentStatus": "pending",
      "deliveryStatus": "on_the_way",
      "canCancel": false,
      "address": { "label": "المنزل", "cityAr": "دمشق", "cityEn": "Damascus", "area": "المزة", "street": "...", "lat": 33.5, "lng": 36.25 },
      "deliveryNotes": "اتصل قبل الوصول",
      "events": {
        "pending": "2026-12-19T20:29:52.000000Z",
        "out_for_delivery": "2026-12-19T21:05:10.000000Z"
      },
      "items": [
        { "nameAr": "عسل الأشواك", "nameEn": "Thorn Honey", "sizeAr": "٥٠٠ غرام", "sizeEn": "500 g", "quantity": 2, "unitPrice": 720, "subtotal": 1440, "image": "https://..." }
      ]
    }
  ],
  "page": 1,
  "lastPage": 1,
  "total": 1,
  "statuses": {
    "pending": { "ar": "قيد المراجعة", "en": "Under review", "step": 1 },
    "confirmed": { "ar": "مؤكَّد", "en": "Confirmed", "step": 2 },
    "preparing": { "ar": "قيد التجهيز", "en": "Preparing", "step": 3 },
    "out_for_delivery": { "ar": "في الطريق إليك", "en": "Out for delivery", "step": 4 },
    "delivered": { "ar": "تم التوصيل", "en": "Delivered", "step": 5 },
    "cancelled": { "ar": "ملغى", "en": "Cancelled", "step": 0 }
  }
}
```

**التتبع:**
- اعمل شريط مراحل من `statuses` مرتبة حسب `step`.
- المرحلة الحالية هي `status`.
- وقت كل مرحلة صارت موجود بـ `events`.
- `cancelled` ما إلها مرحلة بالشريط (`step` = 0).

## 6) تسجيل الخروج: `POST /logout` (بدها توكن)

بيلغي التوكن الحالي. بعدها أي طلب بنفس التوكن بيرجّع `401`.

---

## للتجربة والفيديو

- **الحسابات التجريبية:** زبون عادي وصيدلي معتمد. الإيميلات وكلمات السر بيبعتها حمزة برسالة.
- **حمزة بيغيّر حالة الطلب من عنده،** ومنشوفها بالتطبيق وبصفحة «طلباتي» بالموقع:
  `php artisan store:order-status <رقم الطلب> confirmed|preparing|out_for_delivery|delivered|cancelled`
- **بيضيف عرض،** وبيطلع فوراً بالموقع وبالتطبيق:
  `php artisan store:offer add thorn-honey --percent=20 --until=2026-12-31`
