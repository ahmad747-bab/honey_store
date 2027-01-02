@extends('layouts.info')

@section('icon', '🔒')
@section('title'){{ app()->getLocale() == 'ar' ? 'سياسة الخصوصية' : 'Privacy policy' }}@endsection

@section('content')
        @if(app()->getLocale() == 'ar')
            <h3>ما الذي نحفظه؟</h3>
            <p>عند إنشاء حساب أو طلب: الاسم، رقم الجوال، البريد الإلكتروني، عناوين التوصيل وموقعها على الخريطة إذا حددته، والطلبات ومبالغها.</p>
            <p>عند الدفع عبر شام كاش: رقم العملية أو صورة التحويل التي ترسلها. لا نطلب رقم بطاقة بنكية ولا نحفظه.</p>
            <p>للحسابات التجارية: بيانات النشاط والرخصة أو السجل لمراجعة الطلب.</p>
            <p>كلمة المرور تُحفظ مشفّرة، ولا يستطيع أحد في المتجر قراءتها.</p>
            <h3>لماذا نستخدمها؟</h3>
            <p>لتجهيز الطلب وتوصيله، والتواصل بشأنه، وحساب الأسعار والمكافآت، وحماية الحسابات. لا نبيع بياناتك ولا نؤجرها.</p>
            <h3>من يطّلع عليها؟</h3>
            <p>فريق المتجر، والمندوب الذي يوصل طلبك: يرى الاسم ورقم الجوال والعنوان والمبلغ المطلوب.</p>
            <p>المساعد الذكي يعتمد على خدمة ذكاء اصطناعي خارجية لكتابة الرد، لذلك لا تكتب في المحادثة كلمات مرور أو معلومات حساسة. المحادثة تُحفظ في متصفحك.</p>
            <p>الخرائط والبحث عن العنوان من خدمة OpenStreetMap، والإشعارات تمر عبر خدمة الإشعارات في جهازك.</p>
            <h3>موقعك الجغرافي</h3>
            <p>نطلبه فقط عندما تضغط على زر تحديد الموقع لعنوان التوصيل، ويمكنك الرفض وكتابة العنوان. وموقع المندوب يظهر لك أثناء توصيل طلبك فقط.</p>
            <h3>ملفات الارتباط (Cookies)</h3>
            <p>نستخدم الضروري منها فقط: لبقائك مسجلاً، وحفظ اللغة، وحماية النماذج. لا توجد إعلانات ولا ملفات تتبع لجهات أخرى.</p>
            <h3>حقوقك</h3>
            <p>يمكنك تعديل بياناتك من صفحة حسابك. ولطلب نسخة منها أو حذف الحساب <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">راسلنا على واتساب</a> من الرقم المسجّل. قد نحتفظ بسجل الطلبات السابقة للحسابات المالية.</p>
        @else
            <h3>What we keep</h3>
            <p>When you create an account or order: name, mobile number, email, delivery addresses and their place on the map if you set it, and your orders and amounts.</p>
            <p>When you pay by Sham Cash: the transaction number or the transfer picture you send. We never ask for or keep a bank card number.</p>
            <p>For business accounts: the business details and the licence or register, to review the request.</p>
            <p>Your password is stored encrypted; nobody at the store can read it.</p>
            <h3>Why we use it</h3>
            <p>To prepare and deliver your order, contact you about it, work out prices and rewards, and protect accounts. We do not sell or rent your data.</p>
            <h3>Who sees it</h3>
            <p>The store team, and the courier who delivers your order: they see the name, mobile number, address and the amount due.</p>
            <p>The AI assistant uses an outside AI service to write its answer, so do not type passwords or sensitive information in the chat. The chat is kept in your browser.</p>
            <p>Maps and address search come from OpenStreetMap, and notifications pass through your device’s notification service.</p>
            <h3>Your location</h3>
            <p>We ask for it only when you press the location button for a delivery address; you can refuse and type the address. The courier’s location is shown to you only while your order is being delivered.</p>
            <h3>Cookies</h3>
            <p>Only the necessary ones: to keep you signed in, remember the language and protect the forms. There are no ads and no third-party tracking cookies.</p>
            <h3>Your rights</h3>
            <p>You can edit your details on your account page. To ask for a copy or to delete the account, <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">message us on WhatsApp</a> from the registered number. We may keep past order records for accounting.</p>
        @endif
@endsection
