{{--
    شريط حالة الحساب التجاري (صيدلي / تاجر): يظهر تحت الهيدر في كل الصفحات للحساب التجاري فقط.
    يتغيّر حسب الحالة: قيد المراجعة / معتمد / لم يُعتمد. يمكن إغلاقه، ويعود في الجلسة التالية
    أو إذا تغيّرت حالة الحساب (مفتاح الإغلاق يتضمن الحالة).
--}}
@auth
    @php
        $biz = app(\App\Services\Store\Contracts\AccountService::class)->businessStatus(Auth::user());
    @endphp

    @if ($biz)
        @php
            $typeLabel = config('store.business_types.' . $biz['type'], ['ar' => 'حساب تجاري', 'en' => 'Business']);
            $pct = $biz['discountPercent'];
            $waPhone = config('services.whatsapp.phone');

            $state = $biz['unfinished'] ? 'unfinished' : ($biz['needsReply'] ? 'info' : $biz['status']);
            $ui = match ($state) {
                'approved' => [
                    'class' => 'biz-bar--approved',
                    'icon'  => '💼',
                    'ar'    => $pct > 0
                        ? "حساب {$typeLabel['ar']} معتمد · حسم {$pct}% مفعّل على كل الأسعار"
                        : "حساب {$typeLabel['ar']} معتمد · أسعارك التجارية مفعّلة",
                    'en'    => $pct > 0
                        ? "Approved {$typeLabel['en']} account · {$pct}% off all prices is active"
                        : "Approved {$typeLabel['en']} account · your trade prices are active",
                ],
                'rejected' => [
                    'class' => 'biz-bar--rejected',
                    'icon'  => '⚠️',
                    'ar'    => $biz['note'] ? "لم يُعتمد حسابك التجاري: {$biz['note']}" : 'لم يُعتمد حسابك التجاري بعد — تواصل معنا لتفعيله.',
                    'en'    => $biz['note'] ? "Your business account was not approved: {$biz['note']}" : 'Your business account has not been approved yet — contact us to activate it.',
                ],
                'unfinished' => [
                    'class' => 'biz-bar--pending',
                    'icon'  => '📝',
                    'ar'    => "طلب حساب {$typeLabel['ar']} لسا ما انبعت. كمّل بيانات نشاطك لنراجعه.",
                    'en'    => "Your {$typeLabel['en']} request has not been sent yet. Complete your business details.",
                ],
                'info' => [
                    'class' => 'biz-bar--pending',
                    'icon'  => '✉️',
                    'ar'    => "محتاجين معلومة منك لنعتمد حسابك: {$biz['note']}",
                    'en'    => "We need more details to approve your account: {$biz['note']}",
                ],
                default => [
                    'class' => 'biz-bar--pending',
                    'icon'  => '⏳',
                    'ar'    => $pct > 0
                        ? "حسابك التجاري ({$typeLabel['ar']}) قيد المراجعة — بعد الاعتماد يتفعّل لك حسم {$pct}% على كل الأسعار."
                        : "حسابك التجاري ({$typeLabel['ar']}) قيد المراجعة — بعد الاعتماد تتفعّل أسعارك التجارية.",
                    'en'    => $pct > 0
                        ? "Your business account ({$typeLabel['en']}) is under review — once approved you get {$pct}% off all prices."
                        : "Your business account ({$typeLabel['en']}) is under review — your trade prices activate once approved.",
                ],
            };
            $dismissKey = 'bizbar:' . $state . ($biz['note'] ? ':' . substr(md5($biz['note']), 0, 6) : '');
        @endphp

        <div x-data="{ shown: sessionStorage.getItem(@js($dismissKey)) !== '1' }"
             x-show="shown"
             x-cloak
             x-transition.opacity.duration.200ms
             class="biz-bar {{ $ui['class'] }}"
             role="status"
             data-business-status="{{ $biz['status'] }}">
            <div class="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex items-center gap-2 sm:gap-3">
                <span class="text-base leading-none shrink-0" aria-hidden="true">{{ $ui['icon'] }}</span>
                <p class="flex-1 min-w-0 text-[12.5px] sm:text-sm font-bold leading-snug"
                   x-text="lang === 'ar' ? @js($ui['ar']) : @js($ui['en'])">{{ app()->getLocale() === 'en' ? $ui['en'] : $ui['ar'] }}</p>

                @if (in_array($state, ['info', 'rejected', 'unfinished'], true) && ! request()->routeIs('account.profile'))
                    <a href="{{ route('account.profile') }}#business" class="biz-bar-action shrink-0" x-text="lang === 'ar' ? 'كمّل ملفك' : 'Complete it'">{{ app()->getLocale() === 'en' ? 'Complete it' : 'كمّل ملفك' }}</a>
                @elseif ($biz['status'] === 'rejected' && $waPhone)
                    <a href="https://wa.me/{{ $waPhone }}" target="_blank" rel="noopener"
                       class="biz-bar-action shrink-0"
                       x-text="lang === 'ar' ? 'واتساب' : 'WhatsApp'">{{ app()->getLocale() === 'en' ? 'WhatsApp' : 'واتساب' }}</a>
                @elseif ($biz['status'] !== 'approved' && ! request()->routeIs('account.profile'))
                    <a href="{{ route('account.profile') }}"
                       class="biz-bar-action shrink-0 hidden sm:inline-flex"
                       x-text="lang === 'ar' ? 'حسابي' : 'My account'">{{ app()->getLocale() === 'en' ? 'My account' : 'حسابي' }}</a>
                @endif

                <button type="button"
                        @click="shown = false; sessionStorage.setItem(@js($dismissKey), '1')"
                        class="biz-bar-close shrink-0"
                        :aria-label="lang === 'ar' ? 'إخفاء الشريط' : 'Hide bar'">✕</button>
            </div>
        </div>
    @endif
@endauth
