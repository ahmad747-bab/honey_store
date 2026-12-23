{{--
    ملصقات العبوات: كود QR لكل منتج، جاهزة للطباعة على ورقة A4.
    الكود = رابط /p/{slug}: كاميرا الجوال تفتح الموقع، وماسح التطبيق يفتح المنتج داخله.
--}}
@php($isAr = app()->getLocale() === 'ar')
<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ $isAr ? 'rtl' : 'ltr' }}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $isAr ? 'ملصقات العبوات | عسل إسراء الملكي' : 'Jar labels | Esraa Royal Honey' }}</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="48x48">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&family=El+Messiri:wght@700&display=swap">
    <style>
        * { box-sizing: border-box; margin: 0; }
        body { font-family: 'Cairo', sans-serif; background: #fff8ec; color: #3a1a06; padding: 28px 20px; }
        .bar { max-width: 900px; margin: 0 auto 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; }
        h1 { font-family: 'El Messiri', sans-serif; font-size: 1.7rem; }
        .bar p { color: #7d5a3c; font-size: .92rem; }
        .btn { border: 0; cursor: pointer; font: 700 1rem 'Cairo', sans-serif; color: #3a1a06; background: #f2a516; border-radius: 14px; padding: 10px 26px; text-decoration: none; }
        .btn.is-light { background: #ffefcc; }
        .sheet { max-width: 900px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
        .label { background: #fff; border: 2px solid #f2a516; border-radius: 22px; padding: 14px; text-align: center; break-inside: avoid; }
        .brand { font-family: 'El Messiri', sans-serif; font-size: .95rem; color: #a65109; }
        .name { font-family: 'El Messiri', sans-serif; font-size: 1.15rem; line-height: 1.5; margin-top: 2px; }
        .name-en { font-size: .74rem; color: #7d5a3c; direction: ltr; }
        .qr { display: block; width: 136px; height: 136px; margin: 10px auto 8px; }
        .qr svg { width: 100%; height: 100%; display: block; }
        .hint { font-size: .74rem; color: #7d5a3c; line-height: 1.6; }
        @media print {
            @page { size: A4; margin: 10mm; }
            body { background: #fff; padding: 0; }
            .bar { display: none; }
            .sheet { grid-template-columns: repeat(3, 1fr); gap: 6mm; max-width: none; }
        }
    </style>
</head>
<body>
    <div class="bar">
        <div>
            <h1>{{ $isAr ? '🍯 ملصقات العبوات' : '🍯 Jar labels' }}</h1>
            <p>{{ $isAr ? 'الأكواد بتفتح على:' : 'The codes open:' }} <bdi dir="ltr">{{ url('/') }}</bdi></p>
        </div>
        <div style="display:flex; gap:10px">
            <a class="btn is-light" href="{{ url('/') }}">{{ $isAr ? 'رجوع للموقع' : 'Back to the store' }}</a>
            <button class="btn" type="button" onclick="window.print()">{{ $isAr ? '🖨️ طباعة' : '🖨️ Print' }}</button>
        </div>
    </div>

    <main class="sheet">
        @foreach($products as $product)
            <article class="label">
                <div class="brand">{{ $isAr ? 'عسل إسراء الملكي' : 'Esraa Royal Honey' }}</div>
                <div class="name">{{ $product['nameAr'] }}</div>
                <div class="name-en">{{ $product['nameEn'] }}</div>
                <div class="qr" role="img" aria-label="{{ $isAr ? 'كود' : 'Code for' }} {{ $isAr ? $product['nameAr'] : $product['nameEn'] }}" data-code="{{ route('product.scan', $product['slug']) }}"></div>
                <div class="hint">{{ $isAr ? 'امسح الكود لتشوف فوائده وسعره وتطلبه من جديد' : 'Scan for benefits, price and reordering' }}</div>
            </article>
        @endforeach
    </main>

    {{-- qrcode-generator (Kazuhiko Arase, MIT) --}}
    <script src="{{ asset('js/qrcode.js') }}"></script>
    <script>
        document.querySelectorAll('[data-code]').forEach(function (box) {
            var qr = qrcode(0, 'M');
            qr.addData(box.dataset.code);
            qr.make();
            box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
        });
    </script>
</body>
</html>
