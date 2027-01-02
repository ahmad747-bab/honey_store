<style>
    @keyframes royalSlideOutRtl {
        0% {
            opacity: 0;
            transform: translateX(34px) scale(0.95);
        }
        100% {
            opacity: 1;
            transform: translateX(0) scale(1);
        }
    }

    @keyframes royalSlideOutLtr {
        0% {
            opacity: 0;
            transform: translateX(-34px) scale(0.95);
        }
        100% {
            opacity: 1;
            transform: translateX(0) scale(1);
        }
    }

    /* يستهدف عنوان الهيدر تلقائياً بجانب اللوجو */
    header h1,
    .royal-brand-title {
        display: inline-block;
        animation: royalSlideOutRtl 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    html[dir="ltr"] header h1,
    body[dir="ltr"] header h1,
    html[dir="ltr"] .royal-brand-title,
    body[dir="ltr"] .royal-brand-title {
        animation-name: royalSlideOutLtr;
    }

    header img,
    .royal-logo-ring {
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease;
    }

    /* حركة خفيفة عند المرور على يسار/يمين الهيدر (منطقة اللوجو والعنوان) */
    header:hover header img,
    .royal-brand-group:hover .royal-logo-ring {
        transform: scale(1.06) rotate(-3deg);
    }

    .royal-brand-group:hover .royal-brand-title {
        transform: translateX(-4px);
    }

    html[dir="ltr"] .royal-brand-group:hover .royal-brand-title {
        transform: translateX(4px);
    }
</style>

<div class="flex items-center gap-2 sm:gap-3">
    @guest
        @php
            // العودة لنفس الصفحة بعد الدخول
            $returnQuery = request()->is('access') ? '' : 'return=' . urlencode('/' . ltrim(request()->path(), '/'));
            $loginUrl = route('auth.access') . ($returnQuery ? '?' . $returnQuery : '');
            $registerUrl = route('auth.access') . '?mode=register' . ($returnQuery ? '&' . $returnQuery : '');
        @endphp
        <div x-data="{ menuOpen: false }"
             @mouseenter="if (window.matchMedia('(hover: hover)').matches) menuOpen = true"
             @mouseleave="if (window.matchMedia('(hover: hover)').matches) menuOpen = false"
             @click.outside="menuOpen = false"
             class="relative">

            <div class="flex items-center">
                <a href="{{ $loginUrl }}"
                   @click="if (!window.matchMedia('(hover: hover)').matches && !menuOpen) { $event.preventDefault(); menuOpen = true; }"
                   class="bg-gradient-to-br from-honey-400 to-honey-600 hover:brightness-110 text-white px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition shadow-md whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer">
                    <span x-text="lang === 'ar' ? 'تسجيل الدخول' : 'Login'"></span>
                    <svg class="w-3.5 h-3.5 transition-transform duration-200"
                         :class="menuOpen ? 'rotate-180' : ''"
                         fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 9l-7 7-7-7"></path>
                    </svg>
                </a>
            </div>

            <div x-show="menuOpen"
                 x-cloak
                 x-transition:enter="transition ease-out duration-150"
                 x-transition:enter-start="opacity-0 translate-y-1 scale-95"
                 x-transition:enter-end="opacity-100 translate-y-0 scale-100"
                 x-transition:leave="transition ease-in duration-100"
                 x-transition:leave-start="opacity-100 translate-y-0 scale-100"
                 x-transition:leave-end="opacity-0 translate-y-1 scale-95"
                 style="display: none;"
                 class="absolute end-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-amber-200 py-1.5 z-50 text-start">

                <a href="{{ $loginUrl }}"
                   class="flex items-center justify-between px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-50 transition">
                    <span x-text="lang === 'ar' ? 'تسجيل الدخول' : 'Login'"></span>
                    <span class="text-xs text-amber-600">→</span>
                </a>

                <a href="{{ $registerUrl }}"
                   class="flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-amber-50 hover:text-amber-900 transition border-t border-amber-100">
                    <span x-text="lang === 'ar' ? 'إنشاء حساب جديد' : 'Sign Up'"></span>
                    <span class="text-xs text-amber-600">+</span>
                </a>
            </div>
        </div>
    @endguest

    @auth
        @php
            // نفس كائن المستخدم: العلاقة تُحمَّل مرة واحدة ويستعملها شريط الحالة أيضاً
            $bizBadge = app(\App\Services\Store\Contracts\AccountService::class)->businessStatus(Auth::user());
            $bizType = $bizBadge ? config('store.business_types.' . $bizBadge['type'], ['ar' => 'حساب تجاري', 'en' => 'Business']) : null;
            $bizStatusText = $bizBadge ? ([
                'approved' => ['معتمد', 'Approved'],
                'rejected' => ['لم يُعتمد', 'Not approved'],
            ][$bizBadge['status']] ?? ['قيد المراجعة', 'Under review']) : null;
        @endphp
        <div x-data="{ menuOpen: false }"
             @mouseenter="if (window.matchMedia('(hover: hover)').matches) menuOpen = true"
             @mouseleave="if (window.matchMedia('(hover: hover)').matches) menuOpen = false"
             @click.outside="menuOpen = false"
             class="relative">

            <button type="button"
                    @click="menuOpen = !menuOpen"
                    class="bg-white/70 hover:bg-honey-100 text-honey-900 border border-honey-300 px-3.5 py-2 rounded-full text-sm font-bold transition shadow-sm whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer">
                <span class="{{ $bizBadge ? 'hidden sm:inline' : '' }}" x-text="lang === 'ar' ? 'أهلاً، ' : 'Hi, '"></span>
                <span>{{ Auth::user()->first_name }}</span>
                @if ($bizBadge)
                    <span class="biz-badge biz-badge--{{ in_array($bizBadge['status'], ['approved', 'rejected']) ? $bizBadge['status'] : 'pending' }}"
                          data-business-badge="{{ $bizBadge['type'] }}"
                          :title="lang === 'ar' ? @js($bizType['ar'] . ' — ' . $bizStatusText[0]) : @js($bizType['en'] . ' — ' . $bizStatusText[1])">
                        <span aria-hidden="true">💼</span>
                        <span class="hidden sm:inline" x-text="lang === 'ar' ? @js($bizType['ar']) : @js($bizType['en'])">{{ app()->getLocale() === 'en' ? $bizType['en'] : $bizType['ar'] }}</span>
                    </span>
                @endif
                <svg class="w-3.5 h-3.5 text-amber-700 transition-transform duration-200"
                     :class="menuOpen ? 'rotate-180' : ''"
                     fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 9l-7 7-7-7"></path>
                </svg>
            </button>

            <div x-show="menuOpen"
                 x-cloak
                 x-transition:enter="transition ease-out duration-150"
                 x-transition:enter-start="opacity-0 translate-y-1 scale-95"
                 x-transition:enter-end="opacity-100 translate-y-0 scale-100"
                 x-transition:leave="transition ease-in duration-100"
                 x-transition:leave-start="opacity-100 translate-y-0 scale-100"
                 x-transition:leave-end="opacity-0 translate-y-1 scale-95"
                 style="display: none;"
                 class="absolute end-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-amber-200 py-1.5 z-50 text-start">

                <div class="px-4 py-2 text-xs text-amber-800 bg-amber-50/70 border-b border-amber-100 font-semibold truncate">
                    {{ Auth::user()->full_name }}
                    @if ($bizBadge)
                        <span class="block mt-0.5 font-bold text-[11px] text-amber-700"
                              x-text="lang === 'ar' ? @js('💼 ' . $bizType['ar'] . ' · ' . $bizStatusText[0]) : @js('💼 ' . $bizType['en'] . ' · ' . $bizStatusText[1])">💼 {{ app()->getLocale() === 'en' ? $bizType['en'] . ' · ' . $bizStatusText[1] : $bizType['ar'] . ' · ' . $bizStatusText[0] }}</span>
                    @endif
                </div>

                @if (Auth::user()->isAdmin())
                    <a href="{{ route('admin.home') }}"
                       class="flex items-center gap-2 px-4 py-2.5 text-sm font-extrabold text-honey-900 bg-honey-100 hover:bg-honey-200 transition">
                        <span class="text-base leading-none">👑</span>
                        <span x-text="lang === 'ar' ? 'لوحة الإدارة' : 'Admin dashboard'">{{ app()->getLocale() === 'en' ? 'Admin dashboard' : 'لوحة الإدارة' }}</span>
                    </a>
                @endif

                @foreach ([
                    ['account.profile', '👤', 'حسابي', 'My account'],
                    ['account.orders', '📦', 'طلباتي', 'My orders'],
                    ['account.addresses', '📍', 'عناويني', 'Addresses'],
                ] as [$route, $icon, $ar, $en])
                    <a href="{{ route($route) }}"
                       class="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition {{ request()->routeIs($route) ? 'bg-amber-50 text-amber-900' : 'text-gray-700 hover:bg-amber-50 hover:text-amber-900' }}">
                        <span class="text-base leading-none">{{ $icon }}</span>
                        <span x-text="lang === 'ar' ? @js($ar) : @js($en)">{{ app()->getLocale() === 'en' ? $en : $ar }}</span>
                    </a>
                @endforeach

                @if (config('store.auth_codes.enabled') && ! Auth::user()->email_verified_at)
                    <a href="{{ route('verification.notice') }}"
                       class="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 transition">
                        <span class="text-base leading-none">✉️</span>
                        <span x-text="lang === 'ar' ? 'تأكيد البريد' : 'Verify email'">تأكيد البريد</span>
                    </a>
                @endif

                <form action="{{ route('auth.logout') }}" method="POST" class="block border-t border-amber-100 mt-1">
                    @csrf
                    <button type="submit"
                            class="w-full text-start px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 transition flex items-center justify-between cursor-pointer">
                        <span x-text="lang === 'ar' ? 'تسجيل الخروج' : 'Logout'"></span>
                        <span class="text-xs">⎋</span>
                    </button>
                </form>
            </div>
        </div>
    @endauth

    <button type="button"
            {{-- الصفحات التي نصوصها من السيرفر (data-server-lang) تحتاج إعادة تحميل باللغة الجديدة --}}
            @click="lang = toggleSiteLang(lang)"
            class="bg-white/70 hover:bg-honey-100 text-honey-900 px-3 sm:px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition border border-honey-300 shadow-sm whitespace-nowrap cursor-pointer">
        <span x-text="lang === 'ar' ? 'English' : 'عربي'"></span>
    </button>
</div>