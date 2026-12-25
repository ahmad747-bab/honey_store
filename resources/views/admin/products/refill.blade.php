@extends('admin.layout')
@section('title', 'تعبئة المخزون')

@section('content')
{{-- يُفتح كنافذة فوق الصفحة (data-dialog)، ويعمل كصفحة عادية أيضاً --}}
<div class="card" data-live="dialog">
    <form action="{{ route('admin.products.refill.save') }}" method="POST" class="ask" data-soft>
        @csrf
        <h2 id="dialog-title">{{ $sizes ? 'كم وصلك من كل واحد؟' : 'المخزون تمام' }}</h2>
        @if ($sizes)
            <p>اكتب الكمية الجديدة اللي وصلت، وبتنزاد عالموجود. الفاضي بيضل متل ما هو.</p>
            <ul class="ask-list tall">
                @foreach ($sizes as $size)
                    <li class="refill"><label for="r{{ $size['id'] }}"><b>{{ $size['name'] }}</b><small>{{ $size['size'] }}، {{ $size['stock'] ? 'باقي ' . $size['stock'] : 'خلص' }}</small></label><a href="{{ route('admin.suppliers.create', ['variant' => $size['id']]) }}">اطلبه</a><input id="r{{ $size['id'] }}" type="text" inputmode="decimal" data-num pattern="[0-9]+([.][0-9]+)?" title="اكتب رقم" autocomplete="off" name="add[{{ $size['id'] }}]" placeholder="0"></li>
                @endforeach
            </ul>
        @else
            <p>ما في حجم خلص أو قرّب يخلص.</p>
        @endif
        <div class="ask-end">
            @if ($sizes)<button type="submit" class="btn big grow">زيد الكميات</button>@endif
            <button type="button" class="ghost" data-close>رجوع</button>
        </div>
    </form>
</div>
@endsection
