@extends('errors.layout')
@section('code', '419')
@section('icon', '⏳')
@section('title_ar', 'انتهت صلاحية الصفحة')
@section('title_en', 'Page expired')
@section('message_ar', 'بقيت الصفحة مفتوحة لفترة طويلة فانتهت صلاحية الجلسة لحمايتك. عُد للصفحة السابقة وحدّثها ثم أعد المحاولة.')
@section('message_en', 'The page was open for a long time and your session expired for your security. Go back, refresh and try again.')
@section('actions')
    <a class="btn btn-honey" href="{{ url()->previous() }}">↩ العودة <small>· Go back</small></a>
    <a class="btn btn-ghost" href="{{ url('/') }}">🏡 الصفحة الرئيسية</a>
@endsection
