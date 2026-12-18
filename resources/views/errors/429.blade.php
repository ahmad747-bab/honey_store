@extends('errors.layout')
@section('code', '429')
@section('icon', '🐝')
@section('title_ar', 'طلبات كثيرة خلال وقت قصير')
@section('title_en', 'Too many requests')
@section('message_ar', 'خلية النحل مزدحمة قليلاً! انتظر دقيقة ثم حاول مجدداً.')
@section('message_en', 'The hive is a bit busy. Please wait a minute and try again.')
@section('actions')
    <a class="btn btn-honey" href="{{ url()->previous() }}">↩ العودة <small>· Go back</small></a>
@endsection
