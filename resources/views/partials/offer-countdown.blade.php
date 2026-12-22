{{--
    عدّاد تنازلي حقيقي لنهاية العرض: خلايا عسل عم تفضى مع الوقت.
    $endsAt = وقت النهاية ISO أو null (عرض مفتوح: لا عدّاد ولا استعجال وهمي)، $size = 'lg' | 'sm'،
    $startsAt = بداية العرض (مع lg فقط): لشريط "كم باقي من العسل" بنسبته الحقيقية.
--}}
@php $large = ($size ?? 'sm') === 'lg'; @endphp
@if (! empty($endsAt))
    <div class="of-timer {{ $large ? 'is-lg' : 'is-sm' }}" role="timer" data-offer-countdown="{{ $endsAt }}" :class="lastDay ? 'is-last-day' : ''"
         x-data="offerCountdown(@js($endsAt), @js(now()->toIso8601String()), @js($startsAt ?? null))">
        @if ($large)
            <p class="of-timer-title">
                <span x-show="!lastDay"><x-t ar="الخلية بتتسكّر بعد" en="The hive closes in" /></span>
                <span x-show="lastDay" x-cloak class="of-last"><x-t ar="⏳ آخر النقط! الخلية عم تتسكّر" en="⏳ Last drops! The hive is closing" /></span>
            </p>
        @endif
        <div class="of-count" dir="ltr">
            @foreach ([['d', 'يوم', 'days', 7], ['h', 'ساعة', 'hrs', 24], ['m', 'دقيقة', 'min', 60], ['s', 'ثانية', 'sec', 60]] as [$key, $ar, $en, $max])
                <span class="of-cell" @if ($key === 'd') x-show="d !== '00'" @endif :style="'--lvl:' + Math.min(1, Number({{ $key }}) / {{ $max }})">
                    <b x-text="{{ $key }}" x-effect="{{ $key }}; tick($el)">00</b>
                    <x-t as="i" :ar="$ar" :en="$en" />
                </span>
            @endforeach
        </div>
        @if ($large && ! empty($startsAt))
            <div class="of-tube" data-offer-tube>
                <span class="of-tube-fill" :style="'--left:' + left"><em aria-hidden="true">🐝</em></span>
            </div>
            <p class="of-tube-note" x-text="lang === 'ar' ? 'باقي ' + Math.ceil(left * 100) + '% من وقت العرض' : Math.ceil(left * 100) + '% of the offer time left'"></p>
        @endif
    </div>
@else
    <x-t as="p" class="of-open" ar="🌼 عرض مفتوح حالياً" en="🌼 Ongoing offer" />
@endif

{{-- $bare: المحتوى راجع بطلب fetch، والسكربت والتنسيق موجودين أصلاً بالصفحة --}}
@if (empty($bare))
    @include('partials.offer-countdown-assets')
@endif
