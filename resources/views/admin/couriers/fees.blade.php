@extends('admin.layout')
@section('title', 'المندوبين')
@section('subtitle', 'رسوم التوصيل اللي بيشوفها الزبون بالموقع والتطبيق قبل ما يأكد طلبه')

@section('content')
@include('admin.couriers.tabs')
<form action="{{ route('admin.couriers.fees.save') }}" method="POST" class="form-page">
    @csrf
    <section class="card do">
        <h2>رسوم كل محافظة <small>بالليرة الجديدة</small></h2>
        <div class="four-in fees">
            @foreach (config('store.cities') as $code => $city)
                <label for="fee-{{ $code }}">{{ $city['ar'] }}
                    <input id="fee-{{ $code }}" name="fees[{{ $code }}]" inputmode="numeric" autocomplete="off" dir="ltr" placeholder="بلا سعر" value="{{ old("fees.{$code}", $fees[$code] === null ? '' : $fees[$code] + 0) }}">
                </label>
            @endforeach
        </div>
        <small class="fine-print">اكتب 0 إذا التوصيل مجاني. وإذا تركت الخانة فاضية، بيقرا الزبون إنه المتجر بيخبره بالرسوم. الطلبات القديمة ما بتتغيّر.</small>
        <button type="submit" class="btn">احفظ الرسوم</button>
    </section>
</form>
@endsection
