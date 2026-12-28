@extends('layouts.account')

@section('title_ar', 'الدفع بشام كاش')
@section('title_en', 'Pay with Sham Cash')

@php
    $currency = config('store.currency');
    $amount = number_format($order['totalPrice']);
    $state = $order['transfer']['state'];
    $wa = 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode("مرحباً، أريد دفع الطلب رقم #{$order['id']} بشام كاش، المبلغ {$amount} {$currency['ar']}.");
@endphp

@section('content')
    <a href="{{ route('account.orders') }}#order-{{ $order['id'] }}" class="inline-block text-sm font-bold text-honey-800 hover:underline" data-no-reveal><x-t ar="→ رجوع إلى طلباتي" en="← Back to my orders" /></a>

    <article class="card-honey p-5 sm:p-8 space-y-6" data-no-reveal>
        <header class="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h2 class="font-display text-2xl font-bold honey-text-dark"><x-t ar="الدفع بشام كاش" en="Pay with Sham Cash" /></h2>
                <p class="text-sm text-gray-600"><x-t ar="الطلب" en="Order" /> <span dir="ltr" class="inline-block">#{{ $order['id'] }}</span></p>
            </div>
            <p class="font-display text-3xl font-bold text-honey-800"><span id="pay-amount">{{ $amount }}</span> <x-t :ar="$currency['ar']" :en="$currency['en']" class="text-sm font-sans" /></p>
        </header>

        @if ($state === 'paid')
            <div class="flash flash-ok"><span class="text-lg leading-none">✅</span><x-t ar="وصلتنا دفعتك. شكراً لك!" en="We received your payment. Thank you!" class="flex-1" /></div>
        @else
            @if ($state === 'again')
                <div class="flash flash-warn"><span class="text-lg leading-none">⚠️</span><x-t ar="لم نجد تحويلك في حسابنا. تأكد من رقم العملية ومن أن التحويل اكتمل، ثم أرسله من جديد." en="We could not find your transfer. Check the transaction number and that the transfer went through, then send it again." class="flex-1" /></div>
            @endif

            @if ($order['paymentNote'])
                <p class="rounded-2xl bg-honey-50/70 border border-honey-100 px-4 py-3 text-sm font-bold text-honey-950">⏰ <x-t :ar="$order['paymentNote']['ar']" :en="$order['paymentNote']['en']" /></p>
            @endif

            @if ($state === 'sent')
                <div class="flash flash-ok" id="pay-sent"><span class="text-lg leading-none">⏳</span>
                    <div class="flex-1">
                        <x-t as="p" class="font-extrabold" ar="وصلنا تحويلك، ونتأكد منه الآن" en="We got your transfer and are checking it" />
                        <x-t as="p" class="text-sm" ar="سيظهر الطلب مدفوعاً هنا وفي «طلباتي» بعد أن نتأكد." en="The order will show as paid here and in My orders once we confirm." />
                        @if ($order['transfer']['number'])<p class="text-sm"><x-t ar="رقم العملية:" en="Transaction number:" /> <bdi class="font-bold">{{ $order['transfer']['number'] }}</bdi></p>@endif
                    </div>
                </div>
            @elseif (! $account)
                <div class="rounded-2xl bg-honey-50/70 border border-honey-100 p-5 space-y-3">
                    <x-t as="p" class="font-bold text-honey-950" ar="راسلنا على واتساب لنرسل لك حساب المتجر، ثم أرسل رقم العملية من هنا." en="Message us on WhatsApp for the store account, then send the transaction number here." />
                    <a href="{{ $wa }}" target="_blank" rel="noopener" class="inline-flex rounded-full bg-green-700 hover:bg-green-800 text-white text-sm font-bold px-5 py-2.5 transition"><x-t ar="اطلب الحساب على واتساب" en="Ask for the account on WhatsApp" /></a>
                </div>
            @else
                <section class="grid gap-6 {{ $account['qr'] ? 'sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]' : '' }} items-start">
                    @if ($account['qr'])
                        <figure class="space-y-2 text-center">
                            <img src="{{ $account['qr'] }}" alt="{{ app()->getLocale() === 'ar' ? 'باركود حساب المتجر على شام كاش' : 'Store account QR code on Sham Cash' }}" class="w-full max-w-[260px] mx-auto rounded-2xl border border-honey-200 bg-white p-2">
                            <a href="{{ $account['qr'] }}" download="sham-cash-qr" class="inline-block text-sm font-bold text-honey-800 underline"><x-t ar="حفظ صورة الباركود" en="Save the QR image" /></a>
                        </figure>
                    @endif
                    <div class="space-y-4">
                        <h3 class="font-display text-xl font-bold honey-text-dark"><x-t ar="1. حوّل المبلغ" en="1. Send the amount" /></h3>
                        <p class="text-sm text-gray-700">
                            @if ($account['qr'])<x-t ar="افتح تطبيق شام كاش وامسح الباركود. إذا كنت تطلب من الجوال نفسه، انسخ رقم الحساب." en="Open the Sham Cash app and scan the code. If you are ordering on that same phone, copy the account number." />
                            @else<x-t ar="افتح تطبيق شام كاش وحوّل إلى هذا الحساب." en="Open the Sham Cash app and send to this account." />@endif
                        </p>
                        <dl class="space-y-2 text-sm">
                            @foreach (array_filter([['رقم الحساب', 'Account number', $account['number'], str_replace(' ', '', $account['number'])], $account['address'] ? ['عنوان الحساب', 'Account address', $account['address'], $account['address']] : null, ['المبلغ', 'Amount', $amount, (string) ($order['totalPrice'] + 0)]]) as [$ar, $en, $shown, $copy])
                                <div class="flex items-center gap-3 rounded-xl bg-honey-50/70 border border-honey-100 px-4 py-2.5">
                                    <div class="flex-1 min-w-0"><dt class="text-xs text-gray-600"><x-t :ar="$ar" :en="$en" /></dt><dd class="font-bold text-honey-950 break-all" dir="ltr" style="text-align: start">{{ $shown }}</dd></div>
                                    <button type="button" data-copy="{{ $copy }}" class="shrink-0 rounded-full border border-honey-300 px-4 py-2 font-bold text-honey-800 hover:bg-honey-100 transition"><x-t ar="نسخ" en="Copy" /></button>
                                </div>
                            @endforeach
                            <div class="px-4 text-gray-700"><dt class="inline"><x-t ar="باسم:" en="Name:" /></dt> <dd class="inline font-bold">{{ $account['name'] }}</dd></div>
                        </dl>
                    </div>
                </section>
            @endif

            <details class="border-t border-honey-100 pt-5" @if ($state !== 'sent' || $errors->any()) open @endif>
                <summary class="font-display text-xl font-bold honey-text-dark cursor-pointer">
                    @if ($state === 'sent')<x-t ar="تصحيح ما أرسلته" en="Correct what you sent" />@else<x-t ar="2. أرسل لنا التحويل" en="2. Tell us about the transfer" />@endif
                </summary>
                <form action="{{ route('account.orders.pay.send', $order['id']) }}" method="POST" enctype="multipart/form-data" class="mt-4 space-y-4 max-w-lg" x-data="{ busy: false }" @submit="busy = true">
                    @csrf
                    <x-t as="p" class="text-sm text-gray-700" ar="يكفي واحد منهما: رقم العملية أو صورة التحويل." en="One is enough: the transaction number or a picture of the transfer." />
                    <label class="block text-sm font-bold text-honey-900"><x-t ar="رقم العملية" en="Transaction number" />
                        <input name="number" maxlength="100" dir="ltr" autocomplete="off" value="{{ old('number', $order['transfer']['number']) }}" class="mt-1 w-full rounded-xl border border-honey-300 bg-white px-4 py-3 text-base font-normal focus:outline-none focus:ring-2 focus:ring-honey-400">
                    </label>
                    <label class="block text-sm font-bold text-honey-900"><x-t ar="صورة التحويل" en="Picture of the transfer" />
                        <input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf" class="mt-1 block w-full cursor-pointer rounded-xl border border-dashed border-honey-300 bg-honey-50/60 p-2 text-sm font-normal text-gray-600 file:me-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-honey-200 file:px-4 file:py-2.5 file:font-bold file:text-honey-950">
                    </label>
                    <button type="submit" class="btn-honey !rounded-xl w-full sm:w-auto justify-center" :disabled="busy"><x-t ar="أرسل للمتجر" en="Send to the store" /></button>
                </form>
            </details>
        @endif
    </article>
@endsection

@push('scripts')
<script>
    document.addEventListener('click', async (e) => {
        const button = e.target.closest('[data-copy]');
        if (!button) return;
        const ar = document.documentElement.lang === 'ar';
        try { await navigator.clipboard.writeText(button.dataset.copy); }
        catch { window.prompt(ar ? 'انسخه من هنا:' : 'Copy it from here:', button.dataset.copy); return; }   // النسخ التلقائي يحتاج https
        const was = button.innerHTML;
        button.textContent = ar ? 'تم النسخ' : 'Copied';
        setTimeout(() => { button.innerHTML = was; }, 1500);
    });
</script>
@endpush
