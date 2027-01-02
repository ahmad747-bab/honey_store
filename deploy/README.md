# نقل المتجر إلى سيرفر حقيقي

الأوامر بالترتيب. ما بين `< >` يُستبدل. السكربتات مفحوصة الصياغة، وخطواتها مجرّبة على نسخة منفصلة على ويندوز، لكن **أول تشغيل لها على Ubuntu يكون على سيرفركم**: شغّلوها قبل الافتتاح بأيام، لا ليلته.

## 1. قبل السيرفر

| المطلوب | ملاحظة |
|---|---|
| سيرفر VPS بنظام **Ubuntu 24.04**، ذاكرة 2 غيغا على الأقل (4 أريح) | الاستضافة المشتركة لا تكفي: غالباً MySQL فقط، والمتجر يعمل على PostgreSQL |
| دومين | في إعدادات DNS: سجل `A` للدومين وسجل `A` لـ `www`، كلاهما إلى رقم السيرفر |
| حساب إرسال إيميل (SMTP) | لرموز التأكيد واستعادة كلمة المرور. المنفذ 587، لأن 25 مغلق عند أغلب الشركات |
| الكود مرفوع على GitHub | السيرفر يسحب فرع `hamza-backend` |

## 2. على اللابتوب: حزمة نظيفة

```bash
php artisan store:launch-copy
```

تُنشئ `storage/app/launch`: المنتجات والأسعار والمخزون ورسوم التوصيل وحساب شام كاش، **بلا حسابات ولا طلبات ولا عروض ولا موردين** (`--offers` أو `--suppliers` لإبقائهم). قاعدة اللابتوب لا تتغيّر. الحزمة خاصة، لا تُرفع على GitHub.

```bash
scp -r storage/app/launch deploy/setup-server.sh root@<رقم السيرفر>:/root/
```

## 3. على السيرفر: تركيب كل شيء

```bash
ssh root@<رقم السيرفر>
bash /root/setup-server.sh <example.com> <you@example.com>
```

يركّب البرامج والموقع والقاعدة وشهادة HTTPS والجدار الناري والمهام التلقائية والنسخ اليومي. إذا توقف عند خطوة، تُصلح ويُعاد تشغيله: لا يمسح شيئاً موجوداً.

## 4. الإعدادات الناقصة

```bash
nano /var/www/honey-store/.env
```

- **الإيميل:** `MAIL_MAILER=smtp` ثم `MAIL_HOST` و`MAIL_USERNAME` و`MAIL_PASSWORD` و`MAIL_FROM_ADDRESS`. بعد وصول رسالة تجربة: `STORE_AUTH_CODES=true`.
- **المساعد:** `LLM_API_KEY` من ملف `.env` على اللابتوب.
- **الإشعارات:** `WEB_PUSH_PUBLIC_KEY` و`WEB_PUSH_PRIVATE_KEY` من نفس الملف.

المفاتيح تُنسخ باليد فقط، لا عبر GitHub. ثم حساب الأدمن (يسأل عن كلمة المرور) والفحص:

```bash
cd /var/www/honey-store
runuser -u honey -- php artisan store:admin <you@example.com> --name="<الاسم>" --phone=<09XXXXXXXX>
runuser -u honey -- php artisan store:ready
```

`✘` يجب إصلاحه قبل الافتتاح، و`!` يستحق نظرة.

## 5. من لوحة الأدمن قبل الافتتاح

- [ ] رسوم التوصيل الحقيقية لكل محافظة (المندوبين ← رسوم التوصيل). الأرقام الحالية تجريبية.
- [ ] أسعار ومخزون كل منتج.
- [ ] حساب شام كاش والباركود: تجربة تحويل صغير.
- [ ] المندوبون ومناطقهم، ثم الموردون.
- [ ] طلب تجريبي كامل من جوال: تسجيل، طلب، تجهيز، توصيل، ثم إلغاء طلب ثانٍ.
- [ ] نصوص الخصوصية والشروط والإرجاع (`/privacy` و`/terms` و`/returns`): مراجعة واعتماد من صاحب المتجر.

## 6. تطبيق الموبايل

- **نسخة الويب (`/m`):** ضمن الحزمة، وتستعمل عنوان الموقع نفسه، فتعمل على الدومين الجديد كما هي.
- **ملف APK:** عنوان السيرفر مكتوب داخله، فيحتاج نسخة جديدة مبنية مع `EXPO_PUBLIC_API_URL=https://<example.com>/app`. النسخ القديمة على الجوالات تبقى على العنوان القديم.

## 7. بعد الافتتاح

| الحاجة | الأمر |
|---|---|
| نشر تعديلات مرفوعة على GitHub | `bash /var/www/honey-store/deploy/release.sh` |
| آخر الأخطاء | `tail -50 /var/www/honey-store/storage/logs/laravel-*.log` |
| نسخة احتياطية الآن | `runuser -u honey -- php /var/www/honey-store/artisan store:backup` |

النسخ اليومي (3 فجراً، آخر 14) يبقى على السيرفر نفسه. **مرة بالأسبوع على الأقل** تُسحب نسخة إلى اللابتوب:

```bash
scp -r root@<رقم السيرفر>:/var/backups/honey-store <مجلد على اللابتوب>
```

الرجوع لنسخة (يستبدل القاعدة الحالية كلها، وما دخل بعد النسخة يضيع):

```bash
cd /var/www/honey-store
runuser -u honey -- php artisan down
runuser -u postgres -- pg_restore --clean --if-exists --no-owner --role=honey_store -d honey_store < /var/backups/honey-store/<النسخة>/database.dump
cp -rn /var/backups/honey-store/<النسخة>/files/private/. storage/app/private/ && chown -R honey:honey storage/app
runuser -u honey -- php artisan up
```

لا يُستعمل أبداً على السيرفر: `migrate:fresh` (يمسح القاعدة) ولا `config:cache`.
