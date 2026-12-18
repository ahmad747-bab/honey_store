@extends('layouts.auth-card')

@section('title_ar', 'تأكيد البريد الإلكتروني')
@section('title_en', 'Verify your email')
@section('icon', '✉️')
@section('heading')
    <x-t ar="تأكيد البريد الإلكتروني" en="Verify your email" />
@endsection

@section('content')
    <p class="text-center text-sm text-gray-600 leading-relaxed">
        <x-t ar="أرسلنا رمزاً من 6 أرقام إلى" en="We sent a 6-digit code to" />
        <strong class="block mt-1 text-honey-900 text-base" dir="ltr">{{ $maskedEmail }}</strong>
    </p>

    <form method="POST" action="{{ route('verification.verify') }}" data-auto-submit="true" class="space-y-5">
        @csrf
        @include('partials.otp-input', ['devCode' => $devCode])

        <button type="submit" class="btn-honey w-full !rounded-xl !py-3.5"><x-t ar="تأكيد" en="Verify" /></button>
    </form>

    @include('auth.partials.resend', [
        'action' => route('verification.resend'),
        'seconds' => $resendSeconds,
        'email' => null,
    ])

    <p class="text-center text-xs text-gray-500">
        <x-t ar="الرمز صالح لمدة 5 دقائق. لم يصلك؟ تحقق من مجلد الرسائل غير المرغوب فيها." en="The code is valid for 5 minutes. Didn't get it? Check your spam folder." />
    </p>

    <form method="POST" action="{{ route('auth.logout') }}" class="text-center">
        @csrf
        <button type="submit" class="text-xs font-bold text-honey-700 hover:text-honey-900 transition">
            <x-t ar="ليس بريدك؟ سجّل الخروج" en="Not your email? Log out" />
        </button>
    </form>
@endsection
