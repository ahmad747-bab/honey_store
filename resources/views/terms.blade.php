@extends('layouts.info')

@section('icon', '📜')
@section('title'){{ app()->getLocale() == 'ar' ? 'شروط الاستخدام والبيع' : 'Terms of use and sale' }}@endsection

@section('content')
        @if(app()->getLocale() == 'ar')
            <h3>الحساب</h3>
            <p>المعلومات التي تكتبها يجب أن تكون صحيحة، وأنت مسؤول عن الحفاظ على كلمة المرور. أسعار الصيدليات والتجار تظهر بعد موافقة المتجر على الحساب التجاري.</p>
            <h3>الأسعار والعروض</h3>
            <p>الأسعار بالليرة السورية الجديدة. السعر المعتمد هو الظاهر لحظة تأكيد الطلب، ولا يتغير بعدها. العرض وخصم الحساب التجاري لا يُجمعان: يُطبّق السعر الأقل. رسوم التوصيل حسب المحافظة وتظهر قبل التأكيد.</p>
            <h3>الطلب والتوصيل</h3>
            <p>بعد تأكيد الطلب يراجعه المتجر ويتواصل معك بشأن التوصيل لمنطقتك وموعده. إذا تعذّر التسليم لعدم الرد أو لعدم وضوح العنوان، نتواصل معك لتحديد موعد جديد أو إلغاء الطلب.</p>
            <h3>الدفع</h3>
            <p>نقداً عند الاستلام، أو عبر شام كاش. في الدفع عبر شام كاش يبدأ التجهيز بعد تأكد المتجر من وصول المبلغ، ويُلغى الطلب تلقائياً إذا لم يصل التحويل خلال 24 ساعة.</p>
            <h3>العسل ليس دواء</h3>
            <p>العسل ومنتجات الخلية مواد غذائية طبيعية. المعلومات المنشورة عنها للتعريف فقط، وليست تشخيصاً ولا علاجاً ولا بديلاً عن الطبيب أو الدواء.</p>
            <p>لا يُعطى العسل لمن هم دون السنة من العمر. من لديه حساسية من منتجات النحل أو حالة مرضية يستشير طبيبه قبل الاستعمال.</p>
            <h3>التواصل</h3>
            <p>لأي سؤال أو شكوى <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">راسلنا على واتساب</a>.</p>
        @else
            <h3>Your account</h3>
            <p>The details you enter must be correct, and you are responsible for keeping your password safe. Pharmacy and trader prices appear after the store approves the business account.</p>
            <h3>Prices and offers</h3>
            <p>Prices are in new Syrian pounds. The price that counts is the one shown when you confirm the order; it does not change afterwards. An offer and a business discount are not added together: the lower price applies. Delivery fees depend on the governorate and are shown before you confirm.</p>
            <h3>Orders and delivery</h3>
            <p>After you confirm, the store reviews the order and contacts you about delivery to your area and its time. If delivery fails because nobody answers or the address is unclear, we contact you to set a new time or cancel the order.</p>
            <h3>Payment</h3>
            <p>Cash on delivery, or Sham Cash. With Sham Cash, preparation starts once the store confirms that the amount arrived, and the order is cancelled automatically if no transfer arrives within 24 hours.</p>
            <h3>Honey is not medicine</h3>
            <p>Honey and hive products are natural foods. The information published about them is for general knowledge only; it is not a diagnosis, a treatment or a replacement for a doctor or medicine.</p>
            <p>Do not give honey to children under one year old. Anyone with an allergy to bee products or a medical condition should ask their doctor first.</p>
            <h3>Contact</h3>
            <p>For any question or complaint, <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">message us on WhatsApp</a>.</p>
        @endif
@endsection
