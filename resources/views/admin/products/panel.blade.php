{{-- منتج واحد: الأحجام بأسعارها وكمياتها وكلفتها. $product من AdminProducts::find، $query --}}
@php
    use App\Support\Arabic;
    $ratio = config('store.estimated_cost_ratio');
    $value = fn (array $size, string $field) => old("sizes.{$size['id']}.{$field}", $size[$field]);
@endphp
<div class="panel-in" data-panel="{{ $product['id'] }}">
    <a href="{{ route('admin.products', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>

    <div class="panel-head">
        @if ($product['image'])<img src="{{ $product['image'] }}" alt="" width="64" height="64" class="cover">@endif
        <h2>{{ $product['name'] }}</h2>
        @unless ($product['active'])<span class="pill">مخفي</span>@endunless
    </div>
    <p class="links">
        <a href="{{ route('admin.products.edit', $product['id']) }}" class="ghost">عدّل المعلومات والصور</a>
        @if ($product['active'])<a href="{{ $product['site'] }}" class="ghost" target="_blank" rel="noopener">شوفه بالموقع</a><a href="{{ route('admin.offers.create', ['product' => $product['id']]) }}" class="ghost">اعمل عليه عرض</a>@endif
    </p>

    <dl class="trio">
        <div><dt>انباع بآخر 30 يوم</dt><dd>{{ Arabic::count($product['sold']['count'], 'قطعة', 'قطعتين', 'قطع') }}</dd></div>
        <div><dt>المبيعات</dt><dd>{{ number_format($product['sold']['sales']) }}</dd></div>
        <div><dt>الربح التقريبي</dt><dd class="{{ $product['sold']['profit'] < 0 ? 'loss' : 'gain' }}"><bdi>{{ number_format($product['sold']['profit']) }}</bdi></dd></div>
    </dl>
    @if ($product['offers'])<p class="said">عليه هلأ: {{ implode('، ', $product['offers']) }}. الأسعار تحت هي قبل العرض.</p>@endif

    <form action="{{ route('admin.products.sizes', $product['id']) }}" method="POST" class="do" data-soft data-keep>
        @csrf
        @foreach ($product['sizes'] as $size)
            @php $name = "sizes[{$size['id']}]"; $id = "s{$size['id']}"; @endphp
            <fieldset class="size is-{{ $size['state'] }}" x-data="{ price: '{{ $value($size, 'price') }}', cost: '{{ $value($size, 'cost') }}', on: {{ $value($size, 'active') ? 'true' : 'false' }} }" :class="{ 'is-off': ! on }">
                <legend class="sr">{{ $size['label'] }}</legend>
                <div class="size-top">
                    <strong>{{ $size['label'] }}</strong>
                    @if ($size['state'] === 'out')<span class="pill bad">خلص</span>@elseif ($size['state'] === 'low')<span class="pill st-pending">قرّب يخلص</span>@endif
                    <label class="switch"><input type="hidden" name="{{ $name }}[active]" value="0"><input type="checkbox" name="{{ $name }}[active]" value="1" x-model="on" @checked($value($size, 'active'))><span>معروض</span></label>
                </div>
                <div class="trio-in">
                    <label for="{{ $id }}p">السعر<input id="{{ $id }}p" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="{{ $name }}[price]" x-model="price" value="{{ $value($size, 'price') }}" required></label>
                    <label for="{{ $id }}q">الكمية<input id="{{ $id }}q" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="{{ $name }}[stock]" value="{{ $value($size, 'stock') }}" required></label>
                    <label for="{{ $id }}c">الكلفة<input id="{{ $id }}c" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="{{ $name }}[cost]" x-model="cost" value="{{ $value($size, 'cost') }}" :placeholder="Math.round(price * {{ $ratio }}) || ''"></label>
                </div>
                @if (in_array($size['state'], ['out', 'low'], true))<a class="link" href="{{ route('admin.suppliers.create', ['variant' => $size['id']]) }}">اطلب من المورد</a>@endif
                <input type="hidden" name="{{ $name }}[was]" value="{{ $size['stock'] }}">
                <p class="profit" x-show="on && price > 0" x-data="{ get left() { return Math.round(price - (cost > 0 ? cost : price * {{ $ratio }})) } }" :class="left < 0 ? 'loss' : 'gain'">
                    <span x-text="left < 0 ? 'خسارة بالقطعة' : 'ربح بالقطعة'"></span> <b x-text="Math.abs(left).toLocaleString('en')"></b> <small x-show="! (cost > 0)">(كلفة تقديرية)</small>
                </p>
            </fieldset>
        @endforeach
        <button type="submit" class="btn big">احفظ الأسعار والكميات</button>
    </form>

    <details class="hold">
        <summary>زيد حجم جديد</summary>
        <form action="{{ route('admin.products.size', $product['id']) }}" method="POST" class="do" data-soft>
            @csrf
            <div class="trio-in">
                <label for="ng">الوزن بالغرام<input id="ng" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="grams" required></label>
                <label for="np">السعر<input id="np" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="price" required></label>
                <label for="nq">الكمية<input id="nq" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="stock" required></label>
            </div>
            <button type="submit" class="ghost">ضيف الحجم</button>
        </form>
    </details>

    <form action="{{ route('admin.products.show', $product['id']) }}" method="POST" class="do" data-soft>
        @csrf<input type="hidden" name="visible" value="{{ $product['active'] ? 0 : 1 }}">
        <button type="submit" class="ghost {{ $product['active'] ? 'danger' : '' }}">{{ $product['active'] ? 'خبّيه من الموقع والتطبيق' : 'رجّعه للموقع والتطبيق' }}</button>
    </form>
</div>
