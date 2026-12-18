{{--
    زر "إعادة إرسال الرمز" مع عدّاد تنازلي.
    متغيرات: $action (رابط POST)، $seconds (ثوانٍ قبل السماح)، $email (اختياري: يُرسل مع الطلب)
--}}
<form method="POST" action="{{ $action }}" class="text-center"
      x-data="{ left: {{ (int) $seconds }}, t: null }"
      x-init="t = setInterval(() => { if (left > 0) left--; else clearInterval(t); }, 1000)">
    @csrf
    @if (! empty($email))
        <input type="hidden" name="email" value="{{ $email }}">
    @endif
    <span class="text-sm text-gray-500"><x-t ar="لم يصلك الرمز؟" en="Didn't get the code?" /></span>
    <button type="submit" :disabled="left > 0"
            class="text-sm font-extrabold text-honey-700 hover:text-honey-900 disabled:text-gray-400 disabled:cursor-not-allowed transition">
        <span x-show="left === 0"><x-t ar="إعادة الإرسال" en="Resend" /></span>
        <span x-show="left > 0" x-cloak>
            <x-t ar="إعادة الإرسال بعد" en="Resend in" />
            <span dir="ltr" x-text="left + 's'"></span>
        </span>
    </button>
</form>
