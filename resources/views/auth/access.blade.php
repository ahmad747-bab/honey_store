<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}" x-data="royalAuthPage()" :lang="lang" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title x-text="lang === 'ar' ? 'الدخول وإنشاء الحساب — عسل إسراء الملكي' : 'Login & Register — Esraa Royal Honey'">
        الدخول وإنشاء الحساب — عسل إسراء الملكي
    </title>

    @include('partials.head-assets')
    @include('partials.site-css')
</head>
<body class="min-h-screen flex flex-col text-amber-950">

    @include('partials.site-header', ['subtitleAr' => 'بوابة الدخول والعضويات', 'subtitleEn' => 'Access & Membership Portal'])

    <!-- المحتوى الرئيسي بملء الصفحة -->
    <main class="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 flex items-stretch">
        <div class="w-full bg-white/90 backdrop-blur rounded-[2rem] border border-honey-200 shadow-2xl shadow-honey-900/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12" data-no-reveal>

            <!-- العمود الجانبي: هوية العلامة التجارية ومزايا الحساب -->
            <aside class="lg:col-span-5 honey-banner text-amber-50 p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden">
                @include('partials.bees')

                <div class="relative z-10 space-y-6">
                    <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-300/30 text-amber-200 text-xs font-bold">
                        <span class="w-2 h-2 rounded-full bg-amber-400"></span>
                        <span x-text="lang === 'ar' ? 'أكثر من 30 عاماً في إنتاج العسل الطبيعي' : '30+ Years of Natural Honey Craft'"></span>
                    </div>

                    <div class="flex items-center gap-4">
                        <img src="{{ asset('images/logo.jpg') }}"
                             alt="شعار عسل إسراء الملكي"
                             class="w-16 h-16 rounded-2xl object-cover ring-2 ring-amber-300/70 shadow-lg bg-white">
                        <div>
                            <h1 class="font-display text-2xl sm:text-3xl font-bold honey-text leading-snug"
                                x-text="lang === 'ar' ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'"></h1>
                            <p class="text-amber-200/90 text-xs sm:text-sm font-medium mt-0.5"
                               x-text="lang === 'ar' ? 'نقاء المناحل وثقة الشركاء' : 'Apiary Purity & Partner Trust'">text</p>
                        </div>
                    </div>

                    <p class="text-sm sm:text-base text-amber-100/90 leading-relaxed"
                       x-text="lang === 'ar'
                           ? 'سجّل دخولك للوصول إلى حسابك، أو أنشئ حساباً جديداً كزبون فردي أو كنشاط تجاري ومهني مع إمكانية مراجعة بيانات الاعتماد من قِبل الإدارة.'
                           : 'Sign in to your account or create a new one as an individual customer or a commercial/professional partner with admin verification.'"></p>

                    <div class="space-y-3.5 pt-2">
                        <div class="flex items-start gap-3 bg-white/10 border border-white/10 rounded-2xl p-3.5">
                            <span class="mt-0.5 w-6 h-6 rounded-full bg-amber-400/25 text-amber-200 flex items-center justify-center text-xs font-extrabold shrink-0">1</span>
                            <div>
                                <h2 class="text-sm font-bold text-white"
                                    x-text="lang === 'ar' ? 'حساب الزبون الفردي' : 'Individual Customer'"></h2>
                                <p class="text-xs text-amber-200/85 mt-0.5"
                                   x-text="lang === 'ar' ? 'تسجيل مباشر وسريع للتسوق الفردي بدون تعقيدات أو حقول تحقق إضافية.' : 'Fast direct registration for individual shopping without extra verification fields.'"></p>
                            </div>
                        </div>

                        <div class="flex items-start gap-3 bg-white/10 border border-white/10 rounded-2xl p-3.5">
                            <span class="mt-0.5 w-6 h-6 rounded-full bg-amber-400/25 text-amber-200 flex items-center justify-center text-xs font-extrabold shrink-0">2</span>
                            <div>
                                <h2 class="text-sm font-bold text-white"
                                    x-text="lang === 'ar' ? 'التجار والصيادلة والأنشطة المهنية' : 'Merchants, Pharmacists & Pros'"></h2>
                                <p class="text-xs text-amber-200/85 mt-0.5"
                                   x-text="lang === 'ar' ? 'إدخال بيانات السجل التجاري أو رقم قيد نقابة الصيادلة أو وصف النشاط ليراجعها الأدمن ويعتمد الحساب.' : 'Submit commercial register, syndicate ID, or activity details for admin review and approval.'"></p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="relative z-10 pt-8 mt-8 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200/80">
                    <span x-text="lang === 'ar' ? 'تفضل استكشاف المنتجات أولاً؟' : 'Want to browse products first?'"></span>
                    <a href="{{ url('/') }}"
                       class="btn-honey !py-2 !px-4 text-xs">
                        <span x-text="lang === 'ar' ? 'المتابعة كضيف' : 'Continue as Guest'"></span>
                        <span>←</span>
                    </a>
                </div>
            </aside>

            <!-- العمود الأساسي: التبويبات والنماذج -->
            <section class="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
                <div class="max-w-2xl w-full mx-auto">

                    <!-- أزرار التبديل بين الدخول والتسجيل -->
                    <div class="grid grid-cols-2 gap-2 p-1.5 bg-amber-50 border border-amber-200/80 rounded-2xl mb-7">
                        <button type="button"
                                @click="switchTab('login')"
                                :class="activeTab === 'login'
                                    ? 'bg-gradient-to-br from-honey-400 to-honey-600 text-white shadow-md'
                                    : 'text-amber-900 hover:bg-amber-100/70'"
                                class="py-3 px-4 rounded-xl text-sm font-extrabold transition cursor-pointer">
                            <span x-text="lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'"></span>
                        </button>

                        <button type="button"
                                @click="switchTab('register')"
                                :class="activeTab === 'register'
                                    ? 'bg-gradient-to-br from-honey-400 to-honey-600 text-white shadow-md'
                                    : 'text-amber-900 hover:bg-amber-100/70'"
                                class="py-3 px-4 rounded-xl text-sm font-extrabold transition cursor-pointer">
                            <span x-text="lang === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'"></span>
                        </button>
                    </div>

                    <!-- رسائل الأخطاء والحالة من الخادم -->
                    @if ($errors->any())
                        <div class="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                            <div class="font-bold mb-1.5"
                                 x-text="lang === 'ar' ? 'يرجى التحقق من الحقول التالية:' : 'Please check the following fields:'"></div>
                            <ul class="list-disc list-inside space-y-1 text-xs sm:text-sm">
                                @foreach ($errors->all() as $error)
                                    <li>{{ $error }}</li>
                                @endforeach
                            </ul>
                        </div>
                    @endif

                    @if (session('status'))
                        <div class="mb-6 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800">
                            {{ session('status') }}
                        </div>
                    @endif

                    <!-- نموذج تسجيل الدخول -->
                    <form x-show="activeTab === 'login'"
                          x-cloak
                          method="POST"
                          action="{{ route('auth.login.submit') }}"
                          @submit="validateLoginForm($event)"
                          novalidate
                          class="space-y-5">
                        @csrf

                        <div>
                            <h2 class="text-xl sm:text-2xl font-extrabold text-amber-950"
                                x-text="lang === 'ar' ? 'مرحباً بعودتك' : 'Welcome Back'"></h2>
                            <p class="text-sm text-amber-800/80 mt-1"
                               x-text="lang === 'ar' ? 'أدخل بريدك الإلكتروني وكلمة المرور للمتابعة.' : 'Enter your email and password to continue.'"></p>
                        </div>

                        <div>
                            <label for="login_email" class="block text-sm font-bold text-amber-950 mb-1.5">
                                <span x-text="lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'"></span>
                                <span class="text-red-600">*</span>
                            </label>
                            <input id="login_email"
                                   type="email"
                                   name="email"
                                   value="{{ old('email') }}"
                                   x-model="login.email"
                                   @input="validateLoginEmail()"
                                   @blur="validateLoginEmail()"
                                   required
                                   placeholder="name@example.com"
                                   class="w-full px-4 py-3 rounded-xl border text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:ring-2 transition"
                                   :class="login.emailError ? 'border-red-400 focus:ring-red-200' : 'border-amber-200 focus:border-amber-500 focus:ring-amber-200'">
                            <p x-show="login.emailError" x-text="login.emailError" class="mt-1.5 text-xs font-semibold text-red-600"></p>
                        </div>

                        <div>
                            <div class="flex items-center justify-between mb-1.5">
                                <label for="login_password" class="block text-sm font-bold text-amber-950">
                                    <span x-text="lang === 'ar' ? 'كلمة المرور' : 'Password'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <button type="button"
                                        @click="login.showPassword = !login.showPassword"
                                        class="text-xs font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
                                        x-text="login.showPassword ? (lang === 'ar' ? 'إخفاء' : 'Hide') : (lang === 'ar' ? 'إظهار' : 'Show')"></button>
                            </div>
                            <input id="login_password"
                                   :type="login.showPassword ? 'text' : 'password'"
                                   name="password"
                                   x-model="login.password"
                                   @input="login.passwordError = ''"
                                   required
                                   placeholder="••••••••"
                                   class="w-full px-4 py-3 rounded-xl border border-amber-200 text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition">
                            <p x-show="login.passwordError" x-text="login.passwordError" class="mt-1.5 text-xs font-semibold text-red-600"></p>
                        </div>

                        <div class="flex items-center justify-between">
                            <label class="inline-flex items-center gap-2 text-sm font-medium text-amber-900 cursor-pointer select-none">
                                <input type="checkbox"
                                       name="remember"
                                       value="1"
                                       {{ old('remember') ? 'checked' : '' }}
                                       class="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500">
                                <span x-text="lang === 'ar' ? 'تذكرني على هذا الجهاز' : 'Remember me on this device'"></span>
                            </label>
                            @if (config('store.auth_codes.enabled'))
                                <a href="{{ route('password.request') }}"
                                   class="text-sm font-bold text-amber-700 hover:text-amber-900 transition"
                                   x-text="lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'">نسيت كلمة المرور؟</a>
                            @endif
                        </div>

                        <button type="submit"
                                class="btn-honey w-full !rounded-xl !py-3.5 text-sm sm:text-base cursor-pointer">
                            <span x-text="lang === 'ar' ? 'دخول إلى الحساب' : 'Sign In'"></span>
                        </button>
                    </form>

                    <!-- نموذج إنشاء حساب جديد -->
                    <form x-show="activeTab === 'register'"
                          x-cloak
                          method="POST"
                          action="{{ route('auth.register.submit') }}"
                          @submit="validateRegisterForm($event)"
                          novalidate
                          class="space-y-5">
                        @csrf

                        <!-- حقل مخفي لحالة الاعتماد الأولية للأدمن -->
                        <input type="hidden"
                               name="verification_status"
                               :value="reg.accountCategory === 'business' ? 'pending' : 'approved'">

                        <div>
                            <h2 class="text-xl sm:text-2xl font-extrabold text-amber-950"
                                x-text="lang === 'ar' ? 'إنشاء حساب جديد' : 'Create a New Account'"></h2>
                            <p class="text-sm text-amber-800/80 mt-1"
                               x-text="lang === 'ar' ? 'اختر نوع عضويتك وأدخل بياناتك بدقة.' : 'Choose your membership type and enter your details accurately.'"></p>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label for="first_name" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'الاسم الأول' : 'First Name'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <input id="first_name"
                                       type="text"
                                       name="first_name"
                                       value="{{ old('first_name') }}"
                                       x-model="reg.firstName"
                                       required
                                       :placeholder="lang === 'ar' ? 'مثال: أحمد' : 'e.g. Ahmad'"
                                       class="w-full px-4 py-3 rounded-xl border border-amber-200 text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition">
                            </div>

                            <div>
                                <label for="last_name" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'الكنية / الاسم الأخير' : 'Last Name'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <input id="last_name"
                                       type="text"
                                       name="last_name"
                                       value="{{ old('last_name') }}"
                                       x-model="reg.lastName"
                                       required
                                       :placeholder="lang === 'ar' ? 'مثال: المحمد' : 'e.g. Al-Mohammad'"
                                       class="w-full px-4 py-3 rounded-xl border border-amber-200 text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <!-- البريد الإلكتروني مع التحقق الصارم من القالب -->
                            <div>
                                <label for="reg_email" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <input id="reg_email"
                                       type="email"
                                       name="email"
                                       value="{{ old('email') }}"
                                       x-model="reg.email"
                                       @input="validateRegEmail()"
                                       @blur="validateRegEmail()"
                                       required
                                       placeholder="example@domain.com"
                                       class="w-full px-4 py-3 rounded-xl border text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:ring-2 transition"
                                       :class="reg.emailError ? 'border-red-400 focus:ring-red-200' : 'border-amber-200 focus:border-amber-500 focus:ring-amber-200'">
                                <p x-show="reg.emailError" x-text="reg.emailError" class="mt-1.5 text-xs font-semibold text-red-600"></p>
                                <p x-show="!reg.emailError"
                                   class="mt-1 text-[11px] text-amber-700/80"
                                   x-text="lang === 'ar' ? 'يجب أن يطابق الصيغة القياسية مثل: name@domain.com' : 'Must follow standard format such as: name@domain.com'"></p>
                            </div>

                            <!-- رقم الهاتف: أرقام فقط وبحد أقصى 10 أرقام -->
                            <div>
                                <div class="flex items-center justify-between mb-1.5">
                                    <label for="reg_phone" class="block text-sm font-bold text-amber-950">
                                        <span x-text="lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'"></span>
                                    </label>
                                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full"
                                          :class="reg.phone.length === 10 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                                          x-text="reg.phone.length + '/10'"></span>
                                </div>
                                <input id="reg_phone"
                                       type="tel"
                                       inputmode="numeric"
                                       name="phone"
                                       maxlength="10"
                                       dir="ltr"
                                       value="{{ old('phone') }}"
                                       x-model="reg.phone"
                                       @input="handlePhoneInput($event)"
                                       @paste="handlePhonePaste($event)"
                                       placeholder="09xxxxxxxx"
                                       class="w-full px-4 py-3 rounded-xl border text-sm text-start bg-amber-50/30 focus:bg-white focus:outline-none focus:ring-2 transition"
                                       :class="reg.phoneLimitNotice ? 'border-amber-500 focus:ring-amber-200' : 'border-amber-200 focus:border-amber-500 focus:ring-amber-200'">
                                <p x-show="reg.phoneLimitNotice"
                                   x-text="lang === 'ar' ? 'الحد الأقصى 10 أرقام فقط؛ تم إيقاف إدخال أرقام إضافية.' : 'Maximum of 10 digits reached; extra digits are blocked.'"
                                   class="mt-1.5 text-xs font-semibold text-amber-800"></p>
                            </div>
                        </div>

                        <!-- اختيار نوع الحساب: زبون عادي أو نشاط تجاري / مهني -->
                        <div>
                            <label class="block text-sm font-bold text-amber-950 mb-2">
                                <span x-text="lang === 'ar' ? 'نوع الحساب / شريحة العضوية' : 'Account Type / Membership Tier'"></span>
                                <span class="text-red-600">*</span>
                            </label>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label :class="reg.accountCategory === 'customer'
                                           ? 'border-amber-600 bg-amber-50/90 ring-2 ring-amber-200'
                                           : 'border-amber-200 bg-white hover:bg-amber-50/40'"
                                       class="relative flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition">
                                    <input type="radio"
                                           name="account_category"
                                           value="customer"
                                           x-model="reg.accountCategory"
                                           class="mt-1 text-amber-600 focus:ring-amber-500">
                                    <div>
                                        <span class="block text-sm font-extrabold text-amber-950"
                                              x-text="lang === 'ar' ? 'زبون عادي' : 'Regular Customer'"></span>
                                        <span class="block text-xs text-amber-800/80 mt-0.5 leading-relaxed"
                                              x-text="lang === 'ar' ? 'حساب مباشر بدون أي حقول تحقق إضافية.' : 'Direct account with no extra verification fields.'"></span>
                                    </div>
                                </label>

                                <label :class="reg.accountCategory === 'business'
                                           ? 'border-amber-600 bg-amber-50/90 ring-2 ring-amber-200'
                                           : 'border-amber-200 bg-white hover:bg-amber-50/40'"
                                       class="relative flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition">
                                    <input type="radio"
                                           name="account_category"
                                           value="business"
                                           x-model="reg.accountCategory"
                                           class="mt-1 text-amber-600 focus:ring-amber-500">
                                    <div>
                                        <span class="block text-sm font-extrabold text-amber-950"
                                              x-text="lang === 'ar' ? 'تاجر / مهني' : 'Merchant / Professional'"></span>
                                        <span class="block text-xs text-amber-800/80 mt-0.5 leading-relaxed"
                                              x-text="lang === 'ar' ? 'تاجر، صيدلي، أو نشاط آخر يتطلب اعتماد الأدمن.' : 'Merchant, pharmacist, or other activity pending admin approval.'"></span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <!-- صندوق بيانات التاجر / الصيدلي / النشاط الآخر -->
                        <div x-show="reg.accountCategory === 'business'"
                             x-cloak
                             x-transition
                             class="rounded-2xl bg-amber-50/80 border border-amber-300/90 p-5 space-y-4">

                            <div class="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/80">
                                <span class="text-sm font-extrabold text-amber-950"
                                      x-text="lang === 'ar' ? 'بيانات التحقق والاعتماد الإداري' : 'Verification & Admin Approval Details'"></span>
                                <span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-200/80 text-amber-950"
                                      x-text="lang === 'ar' ? 'بانتظار مراجعة الأدمن' : 'Pending Admin Review'"></span>
                            </div>

                            <div>
                                <label for="business_role" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'اختر الصفة المهنية / التجارية' : 'Select Commercial / Professional Role'"></span>
                                </label>
                                <select id="business_role"
                                        name="business_role"
                                        x-model="reg.businessRole"
                                        class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white text-amber-950 font-semibold focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                                    <option value="merchant" x-text="lang === 'ar' ? 'تاجر (سجل تجاري)' : 'Merchant (Commercial Register)'"></option>
                                    <option value="pharmacist" x-text="lang === 'ar' ? 'صيدلي (رقم قيد نقابة الصيادلة)' : 'Pharmacist (Syndicate Registration ID)'"></option>
                                    <option value="other_business" x-text="lang === 'ar' ? 'نشاط آخر' : 'Other Activity'"></option>
                                </select>
                            </div>

                            <!-- 1) حقول التاجر: رقم السجل التجاري -->
                            <div x-show="reg.businessRole === 'merchant'" class="space-y-4">
                                <div>
                                    <label for="commercial_register" class="block text-sm font-bold text-amber-950 mb-1.5">
                                        <span x-text="lang === 'ar' ? 'رقم السجل التجاري' : 'Commercial Register Number'"></span>
                                        <span class="text-red-600">*</span>
                                    </label>
                                    <input id="commercial_register"
                                           type="text"
                                           name="commercial_register"
                                           maxlength="60"
                                           :required="reg.accountCategory === 'business' && reg.businessRole === 'merchant'"
                                           value="{{ old('commercial_register') }}"
                                           x-model="reg.commercialRegister"
                                           :placeholder="lang === 'ar' ? 'مثال: 123456 أو CR-98765' : 'e.g. 123456 or CR-98765'"
                                           class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                                    <p class="mt-1 text-xs text-amber-800/80"
                                       x-text="lang === 'ar' ? 'سيتم حفظ رقم السجل التجاري ليقوم مسؤول النظام بالتحقق منه واعتماد الحساب.' : 'The commercial register number will be stored for admin verification and approval.'"></p>
                                </div>
                            </div>

                            <!-- 2) حقول الصيدلي: رقم القيد / الرقم المهني في نقابة الصيادلة -->
                            <div x-show="reg.businessRole === 'pharmacist'" class="space-y-4">
                                <div>
                                    <label for="syndicate_id" class="block text-sm font-bold text-amber-950 mb-1.5">
                                        <span x-text="lang === 'ar' ? 'رقم القيد / الرقم المهني في نقابة الصيادلة' : 'Pharmacists Syndicate ID / Number'"></span>
                                        <span class="text-red-600">*</span>
                                    </label>
                                    <input id="syndicate_id"
                                           type="text"
                                           name="syndicate_id"
                                           maxlength="60"
                                           :required="reg.accountCategory === 'business' && reg.businessRole === 'pharmacist'"
                                           value="{{ old('syndicate_id') }}"
                                           x-model="reg.syndicateId"
                                           :placeholder="lang === 'ar' ? 'مثال: PH-2026-4410' : 'e.g. PH-2026-4410'"
                                           class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                                    <p class="mt-1 text-xs text-amber-800/80"
                                       x-text="lang === 'ar' ? 'يُحفظ رقم نقابة الصيادلة في قاعدة البيانات لمطابقته واعتماد صفة الصيدلي من قِبل الإدارة.' : 'Saved in the database for admin verification of pharmacist status.'"></p>
                                </div>
                            </div>

                            <!-- 3) حقول النشاط الآخر -->
                            <div x-show="reg.businessRole === 'other_business'" class="space-y-4">
                                <div>
                                    <label for="other_activity" class="block text-sm font-bold text-amber-950 mb-1.5">
                                        <span x-text="lang === 'ar' ? 'نوع / وصف النشاط الآخر' : 'Other Activity Type / Description'"></span>
                                        <span class="text-red-600">*</span>
                                    </label>
                                    <input id="other_activity"
                                           type="text"
                                           name="other_activity"
                                           maxlength="150"
                                           :required="reg.accountCategory === 'business' && reg.businessRole === 'other_business'"
                                           value="{{ old('other_activity') }}"
                                           x-model="reg.otherActivity"
                                           :placeholder="lang === 'ar' ? 'مثال: عطار، مركز تغذية، متجر منتجات طبيعية' : 'e.g. herbalist, nutrition center, natural products shop'"
                                           class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                                </div>

                                <div>
                                    <label for="other_reference_code" class="block text-sm font-bold text-amber-950 mb-1.5">
                                        <span x-text="lang === 'ar' ? 'رقم ترخيص أو مرجع إضافي (اختياري)' : 'License or Reference Number (Optional)'"></span>
                                    </label>
                                    <input id="other_reference_code"
                                           type="text"
                                           name="other_reference_code"
                                           maxlength="60"
                                           value="{{ old('other_reference_code') }}"
                                           x-model="reg.otherReferenceCode"
                                           :placeholder="lang === 'ar' ? 'إن وجد' : 'If any'"
                                           class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                                </div>
                            </div>

                            <!-- اسم الجهة / النشاط التجاري -->
                            <div>
                                <label for="business_name" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'اسم النشاط أو الصيدلية أو المؤسسة' : 'Business / Pharmacy / Organization Name'"></span>
                                </label>
                                <input id="business_name"
                                       type="text"
                                       name="business_name"
                                       value="{{ old('business_name') }}"
                                       x-model="reg.businessName"
                                       :placeholder="lang === 'ar' ? 'مثال: صيدلية الشفاء أو مؤسسة العسل الملكي' : 'e.g. Al-Shifa Pharmacy or Royal Honey Co.'"
                                       class="w-full px-4 py-3 rounded-xl border border-amber-300 text-sm bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200">
                            </div>
                        </div>

                        <!-- عنوان التوصيل (اختياري): إن أُدخل يظهر جاهزاً في أول طلب -->
                        <div x-data="{ withAddress: @js((bool) old('address_city_code')) }" class="rounded-2xl border border-amber-200 bg-amber-50/40">
                            <button type="button" @click="withAddress = !withAddress"
                                    class="w-full flex items-center justify-between gap-3 px-4 py-3 text-start cursor-pointer">
                                <span>
                                    <span class="block text-sm font-extrabold text-amber-950">
                                        📍 <span x-text="lang === 'ar' ? 'عنوان التوصيل' : 'Delivery address'"></span>
                                        <span class="text-xs font-semibold text-amber-700" x-text="lang === 'ar' ? '(اختياري)' : '(optional)'"></span>
                                    </span>
                                    <span class="block text-xs text-amber-800/80 mt-0.5"
                                          x-text="lang === 'ar' ? 'أضفه الآن ليظهر جاهزاً عند أول طلب، ويمكنك تغييره وقت الطلب.' : 'Add it now so it is ready for your first order. You can change it at checkout.'"></span>
                                </span>
                                <svg class="w-4 h-4 text-amber-700 transition-transform shrink-0" :class="withAddress ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 9l-7 7-7-7"/></svg>
                            </button>
                            <div x-show="withAddress" x-cloak x-transition class="px-4 pb-4">
                                        @include('partials.address-fields', [
                                            'prefix' => 'address_',
                                            'idp' => 'reg-addr',
                                            'values' => [
                                                'city_code' => old('address_city_code'),
                                                'area' => old('address_area'),
                                                'street_address' => old('address_street_address'),
                                                'details' => old('address_details'),
                                                'latitude' => old('address_latitude'),
                                                'longitude' => old('address_longitude'),
                                            ],
                                        ])
                            </div>
                        </div>

                        <!-- كلمة المرور وتأكيدها -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label for="reg_password" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'كلمة المرور' : 'Password'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <input id="reg_password"
                                       :type="reg.showPasswords ? 'text' : 'password'"
                                       name="password"
                                       x-model="reg.password"
                                       required
                                       :placeholder="lang === 'ar' ? '8 أحرف على الأقل' : 'At least 8 characters'"
                                       class="w-full px-4 py-3 rounded-xl border border-amber-200 text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition">
                            </div>

                            <div>
                                <label for="reg_password_confirmation" class="block text-sm font-bold text-amber-950 mb-1.5">
                                    <span x-text="lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm Password'"></span>
                                    <span class="text-red-600">*</span>
                                </label>
                                <input id="reg_password_confirmation"
                                       :type="reg.showPasswords ? 'text' : 'password'"
                                       name="password_confirmation"
                                       x-model="reg.passwordConfirmation"
                                       required
                                       :placeholder="lang === 'ar' ? 'أعد إدخال كلمة المرور' : 'Re-enter the password'"
                                       class="w-full px-4 py-3 rounded-xl border border-amber-200 text-sm bg-amber-50/30 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 transition">
                            </div>
                        </div>

                        <div class="flex items-center justify-between">
                            <label class="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-900 cursor-pointer select-none">
                                <input type="checkbox"
                                       x-model="reg.showPasswords"
                                       class="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500">
                                <span x-text="lang === 'ar' ? 'إظهار كلمات المرور' : 'Show passwords'"></span>
                            </label>
                        </div>

                        <button type="submit"
                                class="btn-honey w-full !rounded-xl !py-3.5 text-sm sm:text-base cursor-pointer">
                            <span x-text="lang === 'ar' ? 'إنشاء الحساب والمتابعة' : 'Create Account & Continue'"></span>
                        </button>
                        <p class="text-[11px] leading-relaxed text-gray-500 text-center" data-policy-note>
                            <x-t ar="بإنشاء الحساب أنت توافق على" en="By creating an account you agree to the" />
                            <a href="{{ route('terms') }}" target="_blank" class="font-bold underline"><x-t ar="الشروط" en="terms" /></a>
                            <x-t ar="و" en="and the" />
                            <a href="{{ route('privacy') }}" target="_blank" class="font-bold underline"><x-t ar="سياسة الخصوصية" en="privacy policy" /></a>
                        </p>
                    </form>
                </div>
            </section>
        </div>
    </main>

    @include('partials.site-footer')
    @include('partials.cart-drawer')
    @include('partials.chatbot-widget')

    <script>
        function royalAuthPage() {
            const initialTab = new URLSearchParams(window.location.search).get('mode') === 'register'
                ? 'register'
                : '{{ $errors->hasAny(["first_name", "last_name", "phone", "account_category", "business_role", "business_name", "commercial_register", "syndicate_id", "other_activity", "other_reference_code", "password_confirmation"]) ? "register" : "login" }}';

            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

            return {
                lang: document.documentElement.lang === 'en' ? 'en' : 'ar',
                activeTab: initialTab,

                login: {
                    email: @json(old('email', '')),
                    password: '',
                    showPassword: false,
                    emailError: '',
                    passwordError: '',
                },

                reg: {
                    firstName: @json(old('first_name', '')),
                    lastName: @json(old('last_name', '')),
                    email: @json(old('email', '')),
                    phone: String(@json(old('phone', ''))).replace(/\D/g, '').slice(0, 10),
                    accountCategory: @json(old('account_category', 'customer')),
                    businessRole: @json(old('business_role', 'merchant')),
                    commercialRegister: @json(old('commercial_register', '')),
                    syndicateId: @json(old('syndicate_id', '')),
                    otherActivity: @json(old('other_activity', '')),
                    otherReferenceCode: @json(old('other_reference_code', '')),
                    businessName: @json(old('business_name', '')),
                    password: '',
                    passwordConfirmation: '',
                    showPasswords: false,
                    emailError: '',
                    phoneLimitNotice: false,
                },

                switchTab(tab) {
                    this.activeTab = tab;
                    document.documentElement.lang = this.lang;
                    document.body.dir = this.lang === 'ar' ? 'rtl' : 'ltr';
                },

                validateLoginEmail() {
                    const val = (this.login.email || '').trim();
                    if (!val) {
                        this.login.emailError = this.lang === 'ar'
                            ? 'البريد الإلكتروني مطلوب.'
                            : 'Email address is required.';
                        return false;
                    }
                    if (!emailPattern.test(val)) {
                        this.login.emailError = this.lang === 'ar'
                            ? 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).'
                            : 'Invalid email format (e.g., name@domain.com).';
                        return false;
                    }
                    this.login.emailError = '';
                    return true;
                },

                validateLoginForm(e) {
                    const okEmail = this.validateLoginEmail();
                    let okPass = true;
                    if (!this.login.password) {
                        this.login.passwordError = this.lang === 'ar'
                            ? 'كلمة المرور مطلوبة.'
                            : 'Password is required.';
                        okPass = false;
                    } else {
                        this.login.passwordError = '';
                    }

                    if (!okEmail || !okPass) {
                        e.preventDefault();
                    }
                },

                handlePhoneInput(e) {
                    const raw = e.target.value || '';
                    const digitsOnly = raw.replace(/\D/g, '');
                    this.reg.phoneLimitNotice = digitsOnly.length > 10;
                    this.reg.phone = digitsOnly.slice(0, 10);
                    e.target.value = this.reg.phone;
                },

                handlePhonePaste(e) {
                    const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
                    const digitsOnly = pasted.replace(/\D/g, '');
                    if (digitsOnly.length > 10) {
                        this.reg.phoneLimitNotice = true;
                    }
                },

                validateRegEmail() {
                    const val = (this.reg.email || '').trim();
                    if (!val) {
                        this.reg.emailError = this.lang === 'ar'
                            ? 'البريد الإلكتروني مطلوب.'
                            : 'Email address is required.';
                        return false;
                    }
                    if (!emailPattern.test(val)) {
                        this.reg.emailError = this.lang === 'ar'
                            ? 'يجب أن يطابق البريد الإلكتروني القالب الصحيح (مثال: example@domain.com).'
                            : 'Email must match a valid format (e.g., example@domain.com).';
                        return false;
                    }
                    this.reg.emailError = '';
                    return true;
                },

                validateRegisterForm(e) {
                    const okEmail = this.validateRegEmail();
                    this.reg.phone = (this.reg.phone || '').replace(/\D/g, '').slice(0, 10);

                    if (!okEmail) {
                        e.preventDefault();
                        document.getElementById('reg_email')?.focus();
                    }
                }
            };
        }
    </script>
</body>
</html>