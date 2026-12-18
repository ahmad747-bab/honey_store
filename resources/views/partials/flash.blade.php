{{--
    رسائل الحالة الموحّدة:
    - session('flash')       => ['ar' => ..., 'en' => ...]  (نجاح)
    - session('flash_error') => ['ar' => ..., 'en' => ...]  (تنبيه)
    - session('status')      => نص عربي (من صفحات الدخول القديمة)
    - $errors                => أخطاء التحقق من الحقول
    متغير اختياري: $errorBag (اسم حقيبة الأخطاء)
--}}
@php $bag = $errors->getBag($errorBag ?? 'default'); @endphp

@if (session('flash'))
    <div class="flash flash-ok" role="status" x-data="{ show: true }" x-show="show" x-transition.opacity>
        <span class="text-lg leading-none">✅</span>
        <x-t :ar="session('flash')['ar']" :en="session('flash')['en'] ?? null" class="flex-1" />
        <button type="button" @click="show = false" class="opacity-60 hover:opacity-100" :aria-label="lang === 'ar' ? 'إغلاق' : 'Close'">✕</button>
    </div>
@endif

@if (session('status'))
    <div class="flash flash-ok" role="status">
        <span class="text-lg leading-none">✅</span>
        <span class="flex-1">{{ session('status') }}</span>
    </div>
@endif

@if (session('flash_error'))
    <div class="flash flash-warn" role="alert">
        <span class="text-lg leading-none">⚠️</span>
        <x-t :ar="session('flash_error')['ar']" :en="session('flash_error')['en'] ?? null" class="flex-1" />
    </div>
@endif

@if ($bag->any())
    <div class="flash flash-error" role="alert">
        <span class="text-lg leading-none">⚠️</span>
        <ul class="flex-1 space-y-1">
            @foreach ($bag->all() as $message)
                <li>{{ $message }}</li>
            @endforeach
        </ul>
    </div>
@endif
