@extends('errors.layout')
@section('code', '503')
@section('icon', '🧰')
@section('title_ar', 'المتجر قيد الصيانة')
@section('title_en', 'Under maintenance')
@section('message_ar', 'نقوم ببعض التحسينات وسنعود خلال وقت قصير. شكراً لصبرك.')
@section('message_en', "We're making some improvements and will be back shortly. Thanks for your patience.")
@section('actions')
    <a class="btn btn-honey" href="{{ url()->current() }}">🔄 إعادة المحاولة <small>· Retry</small></a>
@endsection
