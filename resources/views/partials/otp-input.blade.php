{{--
    إدخال رمز التحقق: 6 خانات مع لصق الرمز كاملاً، والانتقال التلقائي، والحذف للخلف.
    القيمة تُرسل في حقل مخفي باسم code.
    متغيرات: $devCode (اختياري — يُعبّأ بزر "استخدام الرمز" في وضع التجربة)
--}}
<div x-data="otpInput()" x-init="init()" class="space-y-3">
    <input type="hidden" name="code" :value="digits.join('')">

    <div class="flex justify-center gap-2 sm:gap-3" dir="ltr" @paste.prevent="onPaste($event)">
        <template x-for="(d, i) in digits" :key="i">
            <input type="text"
                   inputmode="numeric"
                   autocomplete="one-time-code"
                   maxlength="1"
                   :aria-label="(lang === 'ar' ? 'الرقم ' : 'Digit ') + (i + 1)"
                   :value="d"
                   @input="onInput($event, i)"
                   @keydown.backspace="onBackspace($event, i)"
                   @keydown.arrow-left.prevent="focus(i - 1)"
                   @keydown.arrow-right.prevent="focus(i + 1)"
                   @focus="$event.target.select()"
                   class="otp-box"
                   :class="d ? 'is-filled' : ''">
        </template>
    </div>

    @if (! empty($devCode))
        <div class="dev-code">
            <div>
                <x-t ar="وضع التجربة: لا يوجد إرسال إيميل بعد، والرمز هو" en="Test mode: email sending isn't set up yet. Your code is" />
                <strong dir="ltr" class="font-display text-lg tracking-[.3em]">{{ $devCode }}</strong>
            </div>
            <button type="button" @click="fill(@js((string) $devCode))" class="dev-code-btn">
                <x-t ar="استخدام الرمز" en="Use code" />
            </button>
        </div>
    @endif
</div>

@once
    <script>
        function otpInput() {
            return {
                digits: ['', '', '', '', '', ''],
                boxes() { return this.$root.querySelectorAll('.otp-box'); },
                init() { this.$nextTick(() => this.focus(0)); },
                focus(i) { const b = this.boxes()[Math.max(0, Math.min(5, i))]; b && b.focus(); },
                onInput(e, i) {
                    const v = (e.target.value || '').replace(/\D/g, '');
                    if (v.length > 1) { this.fill(v); return; }
                    this.digits[i] = v;
                    e.target.value = v;
                    if (v) {
                        if (i < 5) this.focus(i + 1); else this.autoSubmit();
                    }
                },
                onBackspace(e, i) {
                    if (!this.digits[i] && i > 0) {
                        e.preventDefault();
                        this.digits[i - 1] = '';
                        this.focus(i - 1);
                    } else {
                        this.digits[i] = '';
                    }
                },
                onPaste(e) {
                    this.fill((e.clipboardData || window.clipboardData).getData('text') || '');
                },
                fill(text) {
                    const v = String(text).replace(/\D/g, '').slice(0, 6).split('');
                    this.digits = Array.from({ length: 6 }, (_, k) => v[k] || '');
                    this.$nextTick(() => {
                        this.focus(Math.min(v.length, 5));
                        if (v.length === 6) this.autoSubmit();
                    });
                },
                autoSubmit() {
                    // إرسال تلقائي عندما تكتمل الخانات وكان النموذج لا يحتاج حقولاً أخرى
                    const form = this.$root.closest('form');
                    if (form && form.dataset.autoSubmit === 'true' && this.digits.join('').length === 6) {
                        form.requestSubmit();
                    }
                },
            };
        }
    </script>
@endonce
