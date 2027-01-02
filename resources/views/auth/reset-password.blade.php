@extends('layouts.auth-card')

@section('title_ar', 'تعيين كلمة مرور جديدة')
@section('title_en', 'Set a new password')
@section('icon', '🔐')
@section('heading')
    <x-t ar="كلمة مرور جديدة" en="New password" />
@endsection

@section('content')
    @if ($maskedEmail)
        <p class="text-center text-sm text-gray-600 leading-relaxed">
            <x-t ar="أدخل الرمز المرسل إلى" en="Enter the code sent to" />
            <strong class="block mt-1 text-honey-900 text-base" dir="ltr">{{ $maskedEmail }}</strong>
        </p>
    @endif

    <form method="POST" action="{{ route('password.update') }}" class="space-y-5" novalidate x-data="{ show: false }">
        @csrf

        @if ($email)
            <input type="hidden" name="email" value="{{ old('email', $email) }}">
        @else
            <div>
                <label for="email" class="field-label"><x-t ar="البريد الإلكتروني" en="Email" /> <span class="text-red-600">*</span></label>
                <input id="email" name="email" type="email" required dir="ltr" value="{{ old('email') }}"
                       placeholder="name@example.com" class="field-input text-start">
            </div>
        @endif

        <div>
            <p class="field-label text-center"><x-t ar="رمز التحقق" en="Verification code" /></p>
            @include('partials.otp-input', ['devCode' => $devCode])
        </div>

        <div>
            <label for="password" class="field-label"><x-t ar="كلمة المرور الجديدة" en="New password" /> <span class="text-red-600">*</span></label>
            <input id="password" name="password" :type="show ? 'text' : 'password'" minlength="8" required autocomplete="new-password" class="field-input">
            <p class="field-hint"><x-t ar="8 أحرف على الأقل." en="At least 8 characters." /></p>
        </div>
        <div>
            <label for="password_confirmation" class="field-label"><x-t ar="تأكيد كلمة المرور" en="Confirm password" /> <span class="text-red-600">*</span></label>
            <input id="password_confirmation" name="password_confirmation" :type="show ? 'text' : 'password'" required autocomplete="new-password" class="field-input">
        </div>
        <label class="inline-flex items-center gap-2 text-sm font-medium text-amber-900 cursor-pointer select-none">
            <input type="checkbox" x-model="show" class="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500">
            <x-t ar="إظهار كلمات المرور" en="Show passwords" />
        </label>

        <button type="submit" class="btn-honey w-full !rounded-xl !py-3.5"><x-t ar="حفظ كلمة المرور" en="Save password" /></button>
    </form>

    @if ($email)
        @include('auth.partials.resend', [
            'action' => route('password.email'),
            'seconds' => $resendSeconds,
            'email' => $email,
        ])
    @endif

    <div class="text-center">
        <a href="{{ route('auth.access') }}" class="text-sm font-bold text-honey-700 hover:text-honey-900 transition">
            <x-t ar="العودة لتسجيل الدخول" en="Back to sign in" />
        </a>
    </div>
@endsection
