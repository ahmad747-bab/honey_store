{{-- محتوى الخلية بعد كسرها. $product من StoreController@secretOffer، $bare عند الإرجاع بـ fetch --}}
@php $best = $product['offerVariants'][0]; @endphp
<div class="sh-open" data-secret-open="{{ $product['slug'] }}">
    <x-t as="p" class="sh-eyebrow" :ar="'🎉 ' . ($product['offer']['titleAr'] ?: 'لقيته!') . ' · خصم ' . $product['offer']['maxPercent'] . '%'" :en="'🎉 ' . ($product['offer']['titleEn'] ?: 'You found it!') . ' · ' . $product['offer']['maxPercent'] . '% off'" />
    <x-t as="h2" class="sh-title font-display honey-text" :ar="$product['nameAr']" :en="$product['nameEn']" />
    <p class="sh-price">
        <b>{{ number_format($best['price']) }}</b> <x-t ar="ل.ج" en="SYP" />
        <s>{{ number_format($best['basePrice']) }}</s>
        <x-t as="small" :ar="$best['labelAr']" :en="$best['labelEn']" />
    </p>
    <x-t as="p" class="sh-note" ar="هالسعر انفتح إلك إنت، وبيضل معك بكل الموقع لحد ما تتسكّر الخلية." en="This price is unlocked just for you, across the whole site, until the hive closes." />
    @if ($product['endsAt'])
        @include('partials.offer-countdown', ['endsAt' => $product['endsAt'], 'startsAt' => $product['startsAt'], 'size' => 'lg', 'bare' => $bare ?? false])
    @endif
    <div class="sh-actions">
        <button type="button" class="btn-honey" data-offer-add="{{ $best['id'] }}" @click="honeyBurst($el); qty = { [{{ $best['id'] }}]: 1 }; setTimeout(() => addSelectedToCart(), 420)">
            <span>🛒</span><x-t ar="خود العرض" en="Grab the offer" />
        </button>
        @if (count($product['offerVariants']) > 1)
            <a href="{{ $product['pageUrl'] }}" class="btn-glass"><x-t ar="باقي الأحجام" en="Other sizes" /></a>
        @endif
    </div>
</div>
