@extends('layouts.auth-card')

@section('title_ar', 'نسيت كلمة المرور')
@section('title_en', 'Forgot password')
@section('icon', '🔑')
@section('heading')
    <x-t ar="نسيت كلمة المرور؟" en="Forgot your password?" />
@endsection

@section('content')
    <p class="text-center text-sm text-gray-600 leading-relaxed">
        <x-t ar="أدخل بريدك الإلكتروني المسجّل وسنرسل لك رمزاً من 6 أرقام لتعيين كلمة مرور جديدة."
             en="Enter your registered email and we'll send you a 6-digit code to set a new password." />
    </p>

    <form method="POST" action="{{ route('password.email') }}" class="space-y-5" novalidate>
        @csrf
        <div>
            <label for="email" class="field-label"><x-t ar="البريد الإلكتروني" en="Email" /> <span class="text-red-600">*</span></label>
            <input id="email" name="email" type="email" required autofocus autocomplete="email" dir="ltr"
                   value="{{ old('email') }}" placeholder="name@example.com" class="field-input text-start">
        </div>
        <button type="submit" class="btn-honey w-full !rounded-xl !py-3.5"><x-t ar="إرسال الرمز" en="Send code" /></button>
    </form>

    <div class="flex items-center justify-between text-sm">
        <a href="{{ route('password.reset') }}" class="font-bold text-honey-700 hover:text-honey-900 transition">
            <x-t ar="لديّ رمز بالفعل" en="I already have a code" />
        </a>
        <a href="{{ route('auth.access') }}" class="font-bold text-honey-700 hover:text-honey-900 transition">
            <x-t ar="العودة لتسجيل الدخول" en="Back to sign in" />
        </a>
    </div>
@endsection
