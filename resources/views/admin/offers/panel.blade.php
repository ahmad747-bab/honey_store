{{-- عرض واحد: نتيجته، أسعاره، والتحكم فيه. $offer من AdminOffers::find، $query --}}
@php use App\Support\Arabic; $money = fn ($n) => number_format($n); $result = $offer['result']; @endphp
<div class="panel-in" data-panel="{{ $offer['id'] }}">
    <a href="{{ route('admin.offers', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>
    <div class="panel-head">
        @if ($offer['image'])<img src="{{ $offer['image'] }}" alt="" width="64" height="64" class="cover">@endif
        <h2>{{ $offer['name'] }}</h2><span class="off"><bdi>{{ $offer['discount'] }}</bdi></span>
    </div>
    <p class="links"><span class="kind k-{{ $offer['kind'] }}">{{ $offer['title'] ? "موسم: {$offer['title']}" : "العرض {$offer['label']}" }}</span><span class="muted">{{ $offer['size'] }}، {{ $offer['time'] }}</span></p>
    <p class="muted">من {{ $offer['from'] }} {{ $offer['to'] ? "لحد {$offer['to']}" : 'لحتى توقفه' }}@if ($offer['kind'] === 'royal'). مخبّى بالخلية بالموقع، وبهزّة الموبايل بالتطبيق @endif</p>

    <dl class="trio">
        <div><dt>انباع بالعرض</dt><dd>{{ Arabic::count($result['count'], 'قطعة', 'قطعتين', 'قطع') }}</dd></div>
        <div><dt>المبيعات</dt><dd>{{ $money($result['sales']) }}</dd></div>
        <div><dt>{{ $result['profit'] < 0 ? 'الخسارة' : 'الربح' }}</dt><dd class="{{ $result['profit'] < 0 ? 'loss' : 'gain' }}">{{ $money(abs($result['profit'])) }}</dd></div>
    </dl>

    @include('admin.offers.math', ['rows' => $offer['sizes'], 'names' => false])

    @if ($offer['state'] !== 'done')
        @if ($offer['canMove'])
            <details class="hold"><summary>غيّر تاريخ النهاية</summary>
                <form action="{{ route('admin.offers.until', $offer['id']) }}" method="POST" class="do" data-soft>@csrf
                    <label for="until">لحد آخر يوم<input id="until" type="date" class="field" name="until" min="{{ now(config('store.timezone'))->format('Y-m-d') }}" required></label>
                    <button type="submit" class="ghost">احفظ التاريخ</button></form>
            </details>
        @endif
        <form action="{{ route('admin.offers.stop', $offer['id']) }}" method="POST" class="do" data-soft>@csrf
            <button type="submit" class="ghost danger">أوقف العرض</button>
            @if ($offer['mates'])<button type="submit" name="season" value="1" class="ghost danger">أوقف الموسم كله ({{ Arabic::count($offer['mates'] + 1, 'منتج', 'منتجين', 'منتجات') }})</button>@endif
        </form>
    @else
        <div class="do">
            @if ($offer['canRestart'])<form action="{{ route('admin.offers.restart', $offer['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="btn big">رجّعه يشتغل</button></form>@endif
            <a href="{{ route('admin.offers.create', ['like' => $offer['id']]) }}" class="{{ $offer['canRestart'] ? 'ghost' : 'btn' }}">اعمل عرض متله</a>
        </div>
    @endif
</div>
