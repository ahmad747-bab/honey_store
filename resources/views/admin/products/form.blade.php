@extends('admin.layout')
@php $new = $product['id'] === null; @endphp
@section('title', $new ? 'منتج جديد' : $product['name_ar'])
@section('subtitle', $new ? 'بس تحفظ، بيظهر بالموقع والتطبيق فورًا' : 'المعلومات والصور. الأسعار والكميات من صفحة المنتج')

@section('content')
<form action="{{ $new ? route('admin.products.create') : route('admin.products.update', $product['id']) }}" method="POST" enctype="multipart/form-data" class="form-page">
    @csrf
    <section class="card do">
        <h2>المعلومات</h2>
        <div class="pair">
            <label for="name_ar">الاسم بالعربي<input id="name_ar" class="field" name="name_ar" value="{{ old('name_ar', $product['name_ar']) }}" maxlength="150" required></label>
            <label for="name_en">الاسم بالإنكليزي<input id="name_en" class="field" name="name_en" value="{{ old('name_en', $product['name_en']) }}" maxlength="150" dir="ltr" required></label>
        </div>
        <label for="category">القسم
            <select id="category" name="category" required>@foreach ($categories as $id => $name)<option value="{{ $id }}" @selected((int) old('category', $product['category']) === $id)>{{ $name }}</option>@endforeach</select>
        </label>
        <div class="pair">
            @foreach ([['image', 'الصورة الرئيسية', $product['image'], $new], ['detail', 'صورة تانية للتفاصيل (اختياري)', $product['detail'], false]] as [$field, $label, $now, $required])
                <div x-data="{ src: @js($now) }">
                    <label for="{{ $field }}">{{ $label }}</label>
                    <label for="{{ $field }}" class="drop" :class="src && 'has-image'"><img :src="src" x-show="src" alt="" @if ($now) src="{{ $now }}" @else style="display: none" @endif><span x-show="! src"><x-admin.icon name="plus" />اختار صورة</span></label>
                    <input id="{{ $field }}" type="file" name="{{ $field }}" accept="image/jpeg,image/png,image/webp" class="sr" @change="src = $event.target.files[0] ? URL.createObjectURL($event.target.files[0]) : src" @required($required)>
                </div>
            @endforeach
        </div>
    </section>

    @if ($new)
        <section class="card do" x-data="{ rows: @js(array_values(old('sizes', [['grams' => 500, 'price' => '', 'stock' => '', 'cost' => '']]))) }">
            <h2>الأحجام</h2>
            <template x-for="(row, i) in rows" :key="i">
                <div class="size">
                    <div class="four-in">
                        <label>الوزن بالغرام<input type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" :name="`sizes[${i}][grams]`" x-model="row.grams" placeholder="فاضي = عبوة وحدة"></label>
                        <label>السعر<input type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" :name="`sizes[${i}][price]`" x-model="row.price" required></label>
                        <label>الكمية<input type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" :name="`sizes[${i}][stock]`" x-model="row.stock" required></label>
                        <label>الكلفة<input type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" :name="`sizes[${i}][cost]`" x-model="row.cost" :placeholder="Math.round(row.price * {{ config('store.estimated_cost_ratio') }}) || 'إذا بتعرفها'"></label>
                    </div>
                    <button type="button" class="link danger" x-show="rows.length > 1" @click="rows.splice(i, 1)">شيل هالحجم</button>
                </div>
            </template>
            <button type="button" class="ghost" x-show="rows.length < 10" @click="rows.push({ grams: '', price: '', stock: '', cost: '' })"><x-admin.icon name="plus" :size="18" />زيد حجم</button>
        </section>
    @endif

    @foreach ([['benefits', 'الفوائد', 'مثلًا: مضادات الأكسدة'], ['specs', 'المواصفات', 'مثلًا: اللون، الطعم، مكان الإنتاج']] as [$kind, $title, $hint])
        <section class="card do">
            <h2>{{ $title }} <small>(اختياري)</small></h2>
            @foreach (['ar', 'en'] as $lang)
                @php $field = "{$kind}_{$lang}"; $rows = array_values(old("pairs.{$field}", $product['pairs'][$field])); @endphp
                @if ($lang === 'en')<details @if ($rows) open @endif><summary>النص الإنكليزي (للنسخة الإنكليزية من الموقع)</summary>@endif
                <div class="do" x-data="{ rows: @js($rows) }" @if ($lang === 'en') dir="ltr" @endif>
                    <template x-for="(row, i) in rows" :key="i">
                        <div class="pair-row">
                            <input class="field" :name="`pairs[{{ $field }}][${i}][label]`" x-model="row.label" maxlength="80" aria-label="{{ $title }}: العنوان" placeholder="{{ $lang === 'ar' ? $hint : 'Title' }}">
                            <textarea rows="2" :name="`pairs[{{ $field }}][${i}][text]`" x-model="row.text" maxlength="600" aria-label="{{ $title }}: الشرح" placeholder="{{ $lang === 'ar' ? 'الشرح' : 'Text' }}"></textarea>
                            <button type="button" class="arrival-close" aria-label="شيل السطر" @click="rows.splice(i, 1)">×</button>
                        </div>
                    </template>
                    <button type="button" class="ghost" x-show="rows.length < 20" @click="rows.push({ label: '', text: '' })"><x-admin.icon name="plus" :size="18" />{{ $lang === 'ar' ? 'زيد سطر' : 'Add a line' }}</button>
                </div>
                @if ($lang === 'en')</details>@endif
            @endforeach
        </section>
    @endforeach

    <div class="bulk">
        <strong>{{ $new ? 'جاهز؟' : 'خلصت التعديل؟' }}</strong>
        <button type="submit" class="btn">{{ $new ? 'ضيف المنتج' : 'احفظ التعديل' }}</button>
        <a href="{{ route('admin.products', $new ? [] : ['product' => $product['id']]) }}" class="ghost">إلغاء</a>
    </div>
</form>
@endsection
