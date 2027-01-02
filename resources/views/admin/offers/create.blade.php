@extends('admin.layout')
@section('title', 'عرض جديد')
@section('subtitle', 'شوف الربح قبل ما تنشر')

@php
    use App\Services\Admin\AdminOffers;
    $first = fn (string $field, $else = '') => old($field, $start[$field] ?? $else);
    $sizes = collect($products)->mapWithKeys(fn ($p) => [$p['id'] => $p['sizes']]);
@endphp

@section('content')
<form action="{{ route('admin.offers.store') }}" method="POST" class="offer-form" data-preview="{{ route('admin.offers.preview') }}"
      x-data="{ kind: @js($first('kind')), product: @js((string) $first('product')), size: @js((string) $first('size')), type: @js($first('type')), value: @js((string) $first('value')), length: @js(old('length', '7')), sizes: @js($sizes),
                get one() { return this.kind !== 'season' }, get price() { return this.one && this.size !== '' && this.type === 'price' } }">
    @csrf
    <div class="do">
        <section class="card do">
            <h2>نوع العرض</h2>
            <div class="kinds">
                @foreach (AdminOffers::KINDS as $key => [$name, $text])
                    <label><input type="radio" name="kind" value="{{ $key }}" x-model="kind" @if ($season) @change="length = kind === 'season' ? 'date' : '7'" @endif @checked($first('kind') === $key) required><span><b>{{ $name }}</b><small>{{ $text }}</small></span></label>
                @endforeach
            </div>
        </section>

        <section class="card do">
            <h2 x-text="one ? 'المنتج' : 'المنتجات'">المنتج</h2>
            <div class="pair" x-show="one">
                <label for="product">المنتج<select id="product" name="product" x-model="product" @change="size = ''" :disabled="! one"><option value="">اختار</option>@foreach ($products as $p)<option value="{{ $p['id'] }}" @selected((int) $first('product') === $p['id'])>{{ $p['name'] }}</option>@endforeach</select></label>
                <label for="size">الحجم<select id="size" name="size" :disabled="! one || ! product" @change="size = $event.target.value"><option value="">كل الأحجام</option><template x-for="s in sizes[product] ?? []" :key="s.id"><option :value="s.id" x-text="`${s.label} (${s.price.toLocaleString('en')})`" :selected="String(s.id) === size"></option></template></select></label>
            </div>
            <div x-show="! one" @if ($first('kind') !== 'season') style="display: none" @endif class="do">
                <div class="pair">
                    <label for="title">اسم الموسم<input id="title" class="field" name="title" maxlength="120" value="{{ old('title', $start['title'] ?? $season['ar'] ?? '') }}" placeholder="مثلًا: عروض رمضان" :disabled="one" :required="! one"></label>
                    <label for="title_en">الاسم بالإنكليزي (اختياري)<input id="title_en" class="field" name="title_en" maxlength="120" dir="ltr" value="{{ old('title_en', $season['en'] ?? '') }}" :disabled="one"></label>
                </div>
                @if ($season)<p class="said">موسم «{{ $season['ar'] }}» مفتوح هلأ. اللي بتختاره بينضاف عليه، والمنتجات اللي فيه أصلًا مطفية تحت.</p>@endif
                <ul class="tiles">@foreach ($products as $p)<li><label class="{{ $p['taken'] ? 'is-off' : '' }}"><input type="checkbox" name="products[]" value="{{ $p['id'] }}" :disabled="one" @checked(in_array((string) $p['id'], old('products', []), true)) @disabled($p['taken'])>@if ($p['image'])<img src="{{ $p['image'] }}" alt="" width="40" height="40" loading="lazy">@endif<span>{{ $p['name'] }}</span></label></li>@endforeach</ul>
            </div>
        </section>

        <section class="card do">
            <h2>الحسم والمدة</h2>
            <div class="chips" x-show="one && size !== ''" style="display: none"><label><input type="radio" name="type" value="percent" x-model="type"><span>نسبة حسم</span></label><label><input type="radio" name="type" value="price" x-model="type" :disabled="! one || size === ''"><span>سعر جديد</span></label></div>
            <label for="value"><span x-text="price ? 'السعر الجديد بالليرة' : 'نسبة الحسم %'">نسبة الحسم %</span><x-admin.number id="value" name="value" class="field short" x-model="value" value="{{ $first('value') }}" required /></label>

            <div x-show="kind === 'royal'" @if ($first('kind') !== 'royal') style="display: none" @endif class="do"><h3>كم ساعة؟</h3><div class="chips">@foreach ([1, 2, 3, 4, 5] as $h)<label><input type="radio" name="hours" value="{{ $h }}" :disabled="kind !== 'royal'" @checked((int) old('hours', 4) === $h)><span>{{ $h }}</span></label>@endforeach</div><p class="muted">بيبدأ فورًا، وبيوصل إشعار لكل اللي عندهم التطبيق.</p></div>
            <div x-show="kind === 'season' || kind === 'timed'" @if (! in_array($first('kind'), ['season', 'timed'], true)) style="display: none" @endif class="do"><h3>لإيمتى؟</h3>
                <div class="chips">@foreach (['3' => '3 أيام', '7' => 'أسبوع', '14' => 'أسبوعين', '30' => 'شهر', 'date' => 'لتاريخ معيّن'] as $value => $label)<label><input type="radio" name="length" value="{{ $value }}" x-model="length" :disabled="kind === 'royal' || kind === 'permanent'"><span>{{ $label }}</span></label>@endforeach</div>
                <label for="until" x-show="length === 'date'">آخر يوم<input id="until" type="date" class="field short" name="until" value="{{ old('until', $season['until'] ?? '') }}" min="{{ now(config('store.timezone'))->format('Y-m-d') }}" :disabled="length !== 'date' || ! ['season', 'timed'].includes(kind)" :required="length === 'date' && ['season', 'timed'].includes(kind)"></label>
            </div>
            <details class="hold" x-show="kind !== 'royal'"><summary>ابدأه بتاريخ تاني (مو هلأ)</summary><label for="from">تاريخ البداية<input id="from" type="date" class="field short" name="from" value="{{ old('from') }}" min="{{ now(config('store.timezone'))->format('Y-m-d') }}" :disabled="kind === 'royal'"></label></details>
        </section>
    </div>

    <aside class="card do calc">
        <h2>الحاسبة</h2>
        <div class="do" data-preview-box aria-live="polite"><p class="muted">اختار المنتج والحسم لتشوف الربح.</p></div>
        <button type="submit" class="btn big">انشر العرض</button>
        <a href="{{ route('admin.offers') }}" class="ghost">إلغاء</a>
    </aside>
</form>
@endsection
