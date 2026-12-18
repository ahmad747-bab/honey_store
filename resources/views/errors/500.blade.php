@extends('errors.layout')
@section('code', '500')
@section('icon', '🛠️')
@section('title_ar', 'حدث خطأ غير متوقع')
@section('title_en', 'Something went wrong')
@section('message_ar', 'نعتذر، واجهنا مشكلة مؤقتة في الخادم. فريقنا يعمل على حلها، يرجى المحاولة بعد قليل.')
@section('message_en', 'Sorry, we hit a temporary server problem. Please try again in a moment.')
@section('actions')
    <a class="btn btn-honey" href="{{ url()->current() }}">🔄 إعادة المحاولة <small>· Retry</small></a>
    <a class="btn btn-ghost" href="{{ url('/') }}">🏡 الصفحة الرئيسية</a>
@endsection
