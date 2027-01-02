{{-- بطاقة عرض. $product من StoreController@offers، $inSeason: عنوان الموسم مكتوب فوق فما بينعاد، $timer: إخفاء العدّاد إذا كان هو نفسه عدّاد اللوحة --}}
<article class="card-honey of-card" data-offer-card="{{ $product['slug'] }}">
    <a href="{{ $product['pageUrl'] }}" class="of-img zoom-img">
        @if ($product['image'])
            <img src="{{ $product['image'] }}" alt="{{ $product['nameAr'] }}" loading="lazy">
        @endif
        @include('partials.offer-badge', ['offer' => $product['offer'], 'style' => 'ribbon'])
    </a>
    <div class="of-body">
        <a href="{{ $product['pageUrl'] }}" class="of-name"><x-t as="h3" class="font-display text-lg font-bold text-honey-900" :ar="$product['nameAr']" :en="$product['nameEn']" /></a>
        @if ($product['offer']['titleAr'] && empty($inSeason))
            <x-t as="p" class="text-xs font-bold text-honey-700" :ar="'🎁 ' . $product['offer']['titleAr']" :en="'🎁 ' . $product['offer']['titleEn']" />
        @endif
        @if ($timer ?? true)
            <div class="text-honey-700">@include('partials.offer-countdown', ['endsAt' => $product['endsAt'], 'size' => 'sm'])</div>
        @endif
        <ul class="of-sizes">
            @foreach ($product['offerVariants'] as $variant)
                <li>
                    <div class="min-w-0">
                        <x-t as="span" class="block text-xs font-bold text-honey-900" :ar="$variant['labelAr']" :en="$variant['labelEn']" />
                        <span class="flex flex-wrap items-baseline gap-x-1.5">
                            <b class="text-honey-800">{{ number_format($variant['price']) }}</b>
                            <s class="text-[11px] text-gray-400">{{ number_format($variant['basePrice']) }}</s>
                            <x-t class="text-[11px] font-bold text-green-700" :ar="'وفّر ' . number_format($variant['basePrice'] - $variant['price'])" :en="'Save ' . number_format($variant['basePrice'] - $variant['price'])" />
                        </span>
                    </div>
                    <button type="button" class="of-add" data-offer-add="{{ $variant['id'] }}" @click="honeyBurst($el); qty = { [{{ $variant['id'] }}]: 1 }; setTimeout(() => addSelectedToCart(), 420)">
                        <x-t ar="+ أضف" en="+ Add" />
                    </button>
                </li>
            @endforeach
        </ul>
    </div>
</article>
