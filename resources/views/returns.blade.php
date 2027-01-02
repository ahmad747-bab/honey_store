@extends('layouts.info')

@section('icon', '↩️')
@section('title'){{ app()->getLocale() == 'ar' ? 'الإلغاء والإرجاع' : 'Cancellation and returns' }}@endsection

@section('content')
        @if(app()->getLocale() == 'ar')
            <h3>إلغاء الطلب</h3>
            <p>يمكنك إلغاء الطلب بنفسك من «طلباتي» ما دام جديداً. بعد بدء التجهيز <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">راسلنا على واتساب</a> بأسرع وقت.</p>
            <h3>افحص الطلب عند الاستلام</h3>
            <p>تأكد من النوع والحجم وسلامة العبوة قبل أن يغادر المندوب. إذا كان فيها كسر أو خطأ يمكنك رفض استلامها.</p>
            <h3>متى نستبدل أو نرد المبلغ؟</h3>
            <p>إذا وصلك منتج مكسور أو مختلف عن طلبك أو منتهي الصلاحية، راسلنا خلال 48 ساعة من الاستلام مع صورة، ونستبدله أو نرد ثمنه دون أي رسوم توصيل إضافية.</p>
            <h3>ما الذي لا يُرجع؟</h3>
            <p>العسل مادة غذائية، لذلك لا نستطيع استرجاع عبوة فُتحت إلا إذا كان فيها عيب. تبلور العسل الطبيعي ليس عيباً.</p>
            <h3>كيف يُرد المبلغ؟</h3>
            <p>بالطريقة التي دفعت بها: نقداً أو عبر شام كاش، خلال 7 أيام من الموافقة على الإرجاع.</p>
        @else
            <h3>Cancelling an order</h3>
            <p>You can cancel an order yourself from “My orders” while it is new. Once preparation has started, <a class="font-bold underline" href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener">message us on WhatsApp</a> as soon as possible.</p>
            <h3>Check your order on delivery</h3>
            <p>Check the type, size and condition of the jar before the courier leaves. If it is broken or wrong you can refuse it.</p>
            <h3>When we replace or refund</h3>
            <p>If a product arrives broken, different from your order or expired, message us within 48 hours of delivery with a picture. We replace it or refund its price with no extra delivery fee.</p>
            <h3>What cannot be returned</h3>
            <p>Honey is food, so we cannot take back an opened jar unless it has a fault. Natural honey turning to crystals is not a fault.</p>
            <h3>How refunds are paid</h3>
            <p>The same way you paid: cash or Sham Cash, within 7 days of approving the return.</p>
        @endif
@endsection
