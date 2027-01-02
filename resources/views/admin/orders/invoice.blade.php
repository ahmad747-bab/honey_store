{{-- فاتورة طلب للطباعة (A4 أو A5). $order من AdminOrders::invoice. الباركود يفتح تتبّع هذا الطلب --}}
@php
    $money = fn (float $n) => number_format($n);
    $pay = ['cash' => 'عند الاستلام', 'waiting' => 'لم تصل بعد', 'paid' => 'مدفوع', 'refunded' => 'مسترد', 'failed' => 'ملغى'][$order['payment']] ?? '';
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title>فاتورة الطلب {{ $order['id'] }} | عسل إسراء الملكي</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    @include('partials.fonts')
    <style>
        * { box-sizing: border-box; margin: 0; }
        body { font-family: 'Cairo', sans-serif; background: #fff8ec; color: #3a1a06; padding: 24px 16px; line-height: 1.6; }
        .bar { max-width: 760px; margin: 0 auto 18px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
        .btn { border: 0; cursor: pointer; font: 700 1rem 'Cairo', sans-serif; color: #3a1a06; background: #f2a516; border-radius: 14px; padding: 10px 26px; text-decoration: none; }
        .btn.is-light { background: #ffefcc; }
        .paper { max-width: 760px; margin: 0 auto; background: #fff; border: 1px solid #ecd9b8; border-radius: 22px; padding: 34px; }
        header { display: flex; align-items: center; gap: 16px; padding-bottom: 18px; border-bottom: 3px solid #f2a516; }
        header img { border-radius: 50%; }
        header h1 { font-family: 'El Messiri', sans-serif; font-size: 1.6rem; line-height: 1.4; }
        header p { color: #7d5a3c; font-size: .9rem; }
        .no { margin-inline-start: auto; text-align: end; }
        .no b { display: block; font-size: 1.35rem; }
        .void { margin-top: 16px; padding: 8px 14px; border-radius: 12px; background: #fdeadf; color: #7a1f10; font-weight: 700; }
        .who { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; padding: 18px 0; }
        .who small { display: block; color: #7d5a3c; font-size: .8rem; }
        .who div.wide { grid-column: 1 / -1; }
        table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        th { background: #fff3da; font-size: .85rem; text-align: start; padding: 8px 10px; }
        td { padding: 9px 10px; border-bottom: 1px solid #f0e3cd; }
        td small { color: #7d5a3c; }
        tr { break-inside: avoid; }
        .n { text-align: end; white-space: nowrap; }
        .end { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-top: 20px; break-inside: avoid; }
        .sum { flex: 1; max-width: 330px; }
        .sum div { display: flex; justify-content: space-between; gap: 14px; padding: 4px 0; }
        .sum .grand { margin-top: 6px; padding: 10px 14px; border-radius: 14px; background: #3a1a06; color: #ffe2a3; font-weight: 700; font-size: 1.15rem; }
        .follow { display: flex; align-items: center; gap: 12px; max-width: 300px; font-size: .85rem; color: #7d5a3c; }
        .follow b { display: block; color: #3a1a06; font-size: .95rem; }
        .qr { flex: none; width: 116px; height: 116px; }
        .qr svg { width: 100%; height: 100%; display: block; }
        footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #f0e3cd; text-align: center; color: #7d5a3c; font-size: .88rem; }
        @media (max-width: 560px) { .paper { padding: 20px 16px; } header { flex-wrap: wrap; } .no { margin: 0; text-align: start; width: 100%; } .who { grid-template-columns: 1fr; } .end { flex-direction: column-reverse; } .sum { width: 100%; max-width: none; } th, td { padding-inline: 5px; font-size: .88rem; } }
        @media print {
            @page { margin: 12mm; }
            * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body { background: #fff; padding: 0; }
            .bar { display: none; }
            .paper { border: 0; padding: 0; max-width: none; }
        }
    </style>
</head>
<body>
    <div class="bar">
        <a class="btn is-light" href="{{ route('admin.orders', ['order' => $order['id']]) }}">رجوع للطلب</a>
        <button class="btn" type="button" onclick="window.print()">اطبع الفاتورة</button>
    </div>

    <main class="paper">
        <header>
            <img src="{{ asset('images/logo.jpg') }}" alt="" width="72" height="72">
            <div><h1>عسل إسراء الملكي</h1><p>منتجات خلية النحل الطبيعية، منذ 1994</p></div>
            <div class="no"><b>فاتورة <bdi>#{{ $order['id'] }}</bdi></b><p><bdi dir="ltr">{{ $order['date'] }}</bdi></p></div>
        </header>

        @if ($order['status'] === 'cancelled')<p class="void">هذا الطلب ملغى</p>@endif

        <section class="who">
            <div><small>الزبون</small><b>{{ $order['name'] }}</b>@if ($order['business'])<br>{{ $order['business'] }}@endif</div>
            <div><small>الهاتف</small><b><bdi dir="ltr">{{ $order['phone'] ?: '—' }}</bdi></b></div>
            <div class="wide"><small>عنوان التوصيل</small><b>{{ $order['address'] ?: '—' }}</b>@if ($order['details'])<br>{{ $order['details'] }}@endif</div>
            @if ($order['recipient'])<div class="wide"><small>المستلم</small><b>{{ $order['recipient'] }}</b></div>@endif
            @if ($order['notes'])<div class="wide"><small>ملاحظة</small>{{ $order['notes'] }}</div>@endif
        </section>

        <table>
            <thead><tr><th scope="col">المنتج</th><th scope="col" class="n">الكمية</th><th scope="col" class="n">السعر</th><th scope="col" class="n">المجموع</th></tr></thead>
            <tbody>
            @foreach ($order['lines'] as $line)
                <tr><td>{{ $line['name'] }} <small>{{ $line['size'] }}</small></td><td class="n">{{ $line['qty'] }}</td><td class="n">{{ $money($line['sum'] / max(1, $line['qty'])) }}</td><td class="n">{{ $money($line['sum']) }}</td></tr>
            @endforeach
            </tbody>
        </table>

        <section class="end">
            @if ($order['track'])
                <div class="follow"><div class="qr" role="img" aria-label="باركود تتبّع الطلب {{ $order['id'] }}" data-code="{{ $order['track'] }}"></div><p><b>تابع طلبك</b>وجّه كاميرا جوالك على الباركود لتعرف أين صار.</p></div>
            @endif
            <div class="sum">
                @if ($order['discount'] > 0 || $order['deliveryFee'] !== null)<div><span>المجموع</span><span>{{ $money($order['before']) }}</span></div>@endif
                @if ($order['discount'] > 0)<div><span>خصم خليتي</span><span dir="ltr">-{{ $money($order['discount']) }}</span></div>@endif
                @if ($order['deliveryFee'] !== null)<div><span>التوصيل</span><span>{{ $order['deliveryFee'] > 0 ? $money($order['deliveryFee']) : 'مجاني' }}</span></div>@endif
                <div class="grand"><span>الإجمالي</span><span>{{ $money($order['total']) }} ليرة</span></div>
                <div><span>الدفع</span><span>{{ $order['method'] }}@if ($order['payment'] !== 'cash')، {{ $pay }}@endif</span></div>
                @if ($order['due'] > 0)<div><b>المطلوب عند الاستلام</b><b>{{ $money($order['due']) }} ليرة</b></div>@endif
            </div>
        </section>

        <footer>شكراً لاختيارك عسل إسراء الملكي. صحتين وعافية!</footer>
    </main>

    {{-- qrcode-generator (Kazuhiko Arase, MIT) --}}
    <script src="{{ asset('js/qrcode.js') }}"></script>
    <script>
        document.querySelectorAll('[data-code]').forEach(function (box) {
            var qr = qrcode(0, 'M');
            qr.addData(box.dataset.code);
            qr.make();
            box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        });
    </script>
</body>
</html>
