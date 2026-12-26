@extends('admin.layout')
@section('title', 'حساب شام كاش')
@section('subtitle', 'هاد اللي بيشوفه الزبون بالموقع والتطبيق وقت يختار الدفع بشام كاش')

@section('content')
<form action="{{ route('admin.sham-cash.save') }}" method="POST" enctype="multipart/form-data" class="form-page" x-data="{ src: @js($account['qr'] ?? null) }">
    @csrf
    @if (! $account)<div class="owes" role="status"><x-admin.icon name="alert" :size="24" /><p><strong>الحساب لسا مو محطوط</strong>لحد ما تعبّيه، الزبون بيشوف زر واتساب ليطلب منك الحساب.</p></div>@endif
    <section class="card do sham">
        <div>
            <label for="qr">باركود الحساب</label>
            <label for="qr" class="drop" :class="src && 'has-image'"><img :src="src" x-show="src" alt="باركود شام كاش" @if ($account['qr'] ?? null) src="{{ $account['qr'] }}" @else style="display: none" @endif><span x-show="! src"><x-admin.icon name="plus" />اختار صورة الباركود</span></label>
            <input id="qr" type="file" name="qr" accept="image/jpeg,image/png,image/webp" class="sr" @change="src = $event.target.files[0] ? URL.createObjectURL($event.target.files[0]) : src">
            <small class="fine-print">خلي الباركود واضح ومقصوص، بلا باقي الشاشة. اكبس عالصورة لتبدّلها.</small>
        </div>
        <div class="do">
            <label for="name">اسم الحساب<input id="name" class="field" name="name" maxlength="120" value="{{ old('name', $account['name'] ?? '') }}" required></label>
            <label for="number">رقم الحساب<input id="number" class="field" name="number" maxlength="120" dir="ltr" autocomplete="off" spellcheck="false" value="{{ old('number', $account['number'] ?? '') }}" required></label>
            <label for="address">الرمز الطويل تحت الباركود (اختياري)<input id="address" class="field" name="address" maxlength="120" dir="ltr" autocomplete="off" spellcheck="false" value="{{ old('address', $account['address'] ?? '') }}"></label>
            <small class="fine-print">انسخهم من تطبيق شام كاش نسخ، ولا تكتبهم بإيدك. الزبون بينسخهم من عنا متل ما هنن.</small>
            <button type="submit" class="btn">احفظ الحساب</button>
        </div>
    </section>
</form>
@endsection
