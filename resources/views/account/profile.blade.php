@extends('layouts.account')

@section('title_ar', 'معلوماتي')
@section('title_en', 'My details')

@php
    $typeLabels = [
        'merchant'       => ['تاجر', 'Merchant'],
        'pharmacist'     => ['صيدلي', 'Pharmacist'],
        'other_business' => ['نشاط تجاري', 'Business'],
    ];
    [$typeAr, $typeEn] = $account['businessType'] ? ($typeLabels[$account['businessType']] ?? ['حساب تجاري', 'Business']) : ['زبون فردي', 'Individual customer'];
    $approval = $account['approvalStatus'];
    $approvalUi = [
        'pending'  => $account['business']['needsReply'] ?? false
            ? ['محتاجين معلومة منك', 'We need more details', 'bg-sky-100 text-sky-900']
            : ['بانتظار اعتماد الإدارة', 'Pending admin approval', 'bg-amber-100 text-amber-900'],
        'approved' => ['معتمد — أسعار خاصة مفعّلة', 'Approved — special prices active', 'bg-emerald-100 text-emerald-800'],
        'rejected' => ['لم يُعتمد', 'Not approved', 'bg-red-100 text-red-800'],
    ][$approval] ?? null;
    $pwErrors = $errors->getBag('password');
@endphp

@section('content')
    {{-- بطاقات سريعة --}}
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="card-honey p-5">
            <p class="text-xs font-bold text-honey-700"><x-t ar="نوع الحساب" en="Account type" /></p>
            <p class="mt-1 font-display text-xl font-bold honey-text-dark"><x-t :ar="$typeAr" :en="$typeEn" /></p>
            @if ($approvalUi)
                <span class="status-pill mt-2 {{ $approvalUi[2] }}"><x-t :ar="$approvalUi[0]" :en="$approvalUi[1]" /></span>
            @endif
            @if ($account['businessName'])
                <p class="mt-2 text-xs text-gray-500 truncate">{{ $account['businessName'] }}</p>
            @endif
        </div>

        <a href="{{ route('account.orders') }}" class="card-honey p-5 group">
            <p class="text-xs font-bold text-honey-700"><x-t ar="طلباتي" en="My orders" /></p>
            <p class="mt-1 font-display text-3xl font-bold honey-text-dark">{{ $account['ordersCount'] }}</p>
            <p class="mt-1 text-xs font-bold text-honey-600 group-hover:text-honey-800 transition"><x-t ar="عرض الطلبات ←" en="View orders →" /></p>
        </a>

        <a href="{{ route('account.addresses') }}" class="card-honey p-5 group">
            <p class="text-xs font-bold text-honey-700"><x-t ar="عناويني" en="Addresses" /></p>
            <p class="mt-1 font-display text-3xl font-bold honey-text-dark">{{ $account['addressesCount'] }}</p>
            <p class="mt-1 text-xs font-bold text-honey-600 group-hover:text-honey-800 transition"><x-t ar="إدارة العناوين ←" en="Manage addresses →" /></p>
        </a>
    </div>

    @if ($account['business'] && $approval !== 'approved')
        @include('account.partials.business-file', ['file' => $account['business'], 'type' => $account['businessType'], 'rejected' => $approval === 'rejected'])
    @endif

    <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {{-- المعلومات الشخصية --}}
        <section class="card-honey p-6 sm:p-8 lg:col-span-3" data-no-reveal>
            <h2 class="font-display text-2xl font-bold honey-text-dark mb-1"><x-t ar="المعلومات الشخصية" en="Personal details" /></h2>
            <p class="text-sm text-gray-500 mb-6"><x-t ar="تُستخدم هذه البيانات في طلباتك والتواصل معك." en="Used for your orders and to contact you." /></p>

            <form method="POST" action="{{ route('account.profile.update') }}" class="space-y-5" novalidate>
                @csrf
                @method('PUT')

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label for="first_name" class="field-label"><x-t ar="الاسم الأول" en="First name" /> <span class="text-red-600">*</span></label>
                        <input id="first_name" name="first_name" type="text" maxlength="100" required
                               value="{{ old('first_name', $account['firstName']) }}" class="field-input">
                    </div>
                    <div>
                        <label for="last_name" class="field-label"><x-t ar="الكنية / الاسم الأخير" en="Last name" /> <span class="text-red-600">*</span></label>
                        <input id="last_name" name="last_name" type="text" maxlength="100" required
                               value="{{ old('last_name', $account['lastName']) }}" class="field-input">
                    </div>
                </div>

                <div>
                    <label for="email" class="field-label"><x-t ar="البريد الإلكتروني" en="Email" /></label>
                    <input id="email" type="email" value="{{ $account['email'] }}" readonly dir="ltr" class="field-input text-start">
                    <p class="field-hint"><x-t ar="لتغيير البريد الإلكتروني تواصل معنا عبر واتساب." en="To change your email, contact us on WhatsApp." /></p>
                </div>

                <div x-data="{ phone: @js(old('phone', $account['phone'])) }">
                    <label for="phone" class="field-label flex items-center justify-between">
                        <span><x-t ar="رقم الهاتف" en="Phone number" /> <span class="text-red-600">*</span></span>
                        <span class="text-[11px] font-bold px-2 py-0.5 rounded-full"
                              :class="phone.length === 10 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                              x-text="phone.length + '/10'"></span>
                    </label>
                    <input id="phone" name="phone" type="tel" inputmode="numeric" maxlength="10" required dir="ltr"
                           x-model="phone" @input="phone = phone.replace(/\D/g, '').slice(0, 10)"
                           placeholder="09xxxxxxxx" class="field-input text-start">
                </div>

                <div class="flex justify-end">
                    <button type="submit" class="btn-honey !rounded-xl"><x-t ar="حفظ التغييرات" en="Save changes" /></button>
                </div>
            </form>
        </section>

        {{-- تغيير كلمة المرور --}}
        <section class="card-honey p-6 sm:p-8 lg:col-span-2" data-no-reveal x-data="{ show: false }">
            <h2 class="font-display text-2xl font-bold honey-text-dark mb-1"><x-t ar="كلمة المرور" en="Password" /></h2>
            <p class="text-sm text-gray-500 mb-6"><x-t ar="استخدم 8 أحرف على الأقل." en="Use at least 8 characters." /></p>

            @if ($pwErrors->any())
                <div class="flash flash-error mb-5" role="alert">
                    <span class="text-lg leading-none">⚠️</span>
                    <ul class="flex-1 space-y-1">
                        @foreach ($pwErrors->all() as $message)
                            <li>{{ $message }}</li>
                        @endforeach
                    </ul>
                </div>
            @endif

            <form method="POST" action="{{ route('account.password.update') }}" class="space-y-4" novalidate>
                @csrf
                @method('PUT')
                <div>
                    <label for="current_password" class="field-label"><x-t ar="كلمة المرور الحالية" en="Current password" /></label>
                    <input id="current_password" name="current_password" :type="show ? 'text' : 'password'" autocomplete="current-password" required class="field-input">
                </div>
                <div>
                    <label for="new_password" class="field-label"><x-t ar="كلمة المرور الجديدة" en="New password" /></label>
                    <input id="new_password" name="password" :type="show ? 'text' : 'password'" autocomplete="new-password" minlength="8" required class="field-input">
                </div>
                <div>
                    <label for="new_password_confirmation" class="field-label"><x-t ar="تأكيد كلمة المرور الجديدة" en="Confirm new password" /></label>
                    <input id="new_password_confirmation" name="password_confirmation" :type="show ? 'text' : 'password'" autocomplete="new-password" required class="field-input">
                </div>
                <label class="inline-flex items-center gap-2 text-sm font-medium text-amber-900 cursor-pointer select-none">
                    <input type="checkbox" x-model="show" class="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500">
                    <x-t ar="إظهار كلمات المرور" en="Show passwords" />
                </label>
                <button type="submit" class="btn-honey w-full !rounded-xl"><x-t ar="تغيير كلمة المرور" en="Change password" /></button>
            </form>
        </section>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500" data-no-reveal>
        <span>
            <x-t ar="عضو منذ" en="Member since" />
            <span dir="ltr">{{ $account['memberSince'] }}</span>
        </span>
        <form method="POST" action="{{ route('auth.logout') }}">
            @csrf
            <button type="submit" class="font-bold text-red-700 hover:text-red-800 transition"><x-t ar="تسجيل الخروج ⎋" en="Log out ⎋" /></button>
        </form>
    </div>
@endsection
