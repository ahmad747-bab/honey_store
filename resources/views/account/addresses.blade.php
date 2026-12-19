@extends('layouts.account')

@section('title_ar', 'عناويني')
@section('title_en', 'My addresses')

@php
    // النموذج الذي فشل التحقق منه يُفتح تلقائياً بعد إعادة التحميل
    $openForm = old('form_id', $errors->any() ? 'new' : null);
    if (is_string($openForm) && ctype_digit($openForm)) {
        $openForm = (int) $openForm;
    }
    $cities = config('store.cities');
@endphp

@section('content')
    <div x-data="{ editing: @js($openForm) }" class="space-y-5">

        <div class="flex flex-wrap items-center justify-between gap-3" data-no-reveal>
            <div>
                <h2 class="font-display text-2xl font-bold honey-text-dark"><x-t ar="عناوين التوصيل" en="Delivery addresses" /></h2>
                <p class="text-sm text-gray-500"><x-t ar="العنوان الافتراضي يُعبّأ تلقائياً عند إتمام الطلب." en="Your default address is filled in automatically at checkout." /></p>
            </div>
            <button type="button" class="btn-honey !rounded-xl" x-show="editing !== 'new'" @click="editing = 'new'">
                <span>＋</span><x-t ar="إضافة عنوان" en="Add address" />
            </button>
        </div>


        {{-- نموذج إضافة عنوان --}}
        <section x-show="editing === 'new'" x-cloak x-transition class="card-honey p-6 sm:p-8" data-no-reveal>
            <h3 class="font-display text-xl font-bold honey-text-dark mb-5"><x-t ar="عنوان جديد" en="New address" /></h3>
            @include('account.partials.address-form', [
                'action' => route('account.addresses.store'),
                'method' => 'POST',
                'formId' => 'new',
                'address' => null,
                'isFirst' => empty($addresses),
            ])
        </section>

        @forelse ($addresses as $address)
            <article class="card-honey p-5 sm:p-6" data-no-reveal>
                <div x-show="editing !== {{ $address['id'] }}" class="flex flex-col sm:flex-row sm:items-start gap-4">
                    <span class="hex-badge !w-12 !h-12 !text-xl shrink-0">{{ $address['isDefault'] ? '🏡' : '📍' }}</span>
                    <div class="flex-1 min-w-0 space-y-1.5">
                        <div class="flex flex-wrap items-center gap-2">
                            <h3 class="font-display text-lg font-bold honey-text-dark">{{ $address['label'] }}</h3>
                            @if ($address['isDefault'])
                                <span class="status-pill bg-honey-100 text-honey-800">⭐ <x-t ar="الافتراضي" en="Default" /></span>
                            @endif
                            @if ($address['ordersCount'] > 0)
                                <span class="status-pill bg-stone-100 text-stone-600">
                                    <x-t :ar="'مستخدم في ' . $address['ordersCount'] . ' طلب'" :en="'Used in ' . $address['ordersCount'] . ' order(s)'" />
                                </span>
                            @endif
                        </div>
                        <p class="font-bold text-gray-700">
                            <x-t :ar="$address['cityAr']" :en="$address['cityEn']" />@if ($address['area']) — {{ $address['area'] }}@endif
                        </p>
                        <p class="text-sm text-gray-600 leading-relaxed break-words">{{ $address['street'] }}</p>
                        @if ($address['details'])
                            <p class="text-xs text-gray-500">{{ $address['details'] }}</p>
                        @endif
                        @if ($address['lat'] !== null)
                            <a href="https://www.openstreetmap.org/?mlat={{ $address['lat'] }}&mlon={{ $address['lng'] }}#map=18/{{ $address['lat'] }}/{{ $address['lng'] }}" target="_blank" rel="noopener"
                               class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline">📍 <x-t ar="محدد على الخريطة" en="Pinned on the map" /></a>
                        @elseif (! $address['cityCode'])
                            <p class="text-xs font-bold text-amber-700">⚠️ <x-t ar="يرجى تعديل العنوان واختيار المحافظة من القائمة" en="Please edit and choose the governorate from the list" /></p>
                        @endif
                    </div>

                    <div class="flex flex-wrap sm:flex-col gap-2 sm:items-stretch shrink-0">
                        <button type="button" @click="editing = {{ $address['id'] }}"
                                class="rounded-full border border-honey-300 px-4 py-1.5 text-sm font-bold text-honey-800 hover:bg-honey-50 transition">
                            ✏️ <x-t ar="تعديل" en="Edit" />
                        </button>
                        @unless ($address['isDefault'])
                            <form method="POST" action="{{ route('account.addresses.default', $address['id']) }}">
                                @csrf
                                <button type="submit" class="w-full rounded-full border border-honey-300 px-4 py-1.5 text-sm font-bold text-honey-800 hover:bg-honey-50 transition">
                                    ⭐ <x-t ar="اجعله افتراضياً" en="Make default" />
                                </button>
                            </form>
                        @endunless
                        @if ($address['ordersCount'] === 0)
                            <form method="POST" action="{{ route('account.addresses.destroy', $address['id']) }}"
                                  @submit="if (!confirm(lang === 'ar' ? 'حذف هذا العنوان؟' : 'Delete this address?')) $event.preventDefault()">
                                @csrf
                                @method('DELETE')
                                <button type="submit" class="w-full rounded-full border border-red-200 px-4 py-1.5 text-sm font-bold text-red-700 hover:bg-red-50 transition">
                                    🗑️ <x-t ar="حذف" en="Delete" />
                                </button>
                            </form>
                        @endif
                    </div>
                </div>

                {{-- نموذج تعديل هذا العنوان --}}
                <div x-show="editing === {{ $address['id'] }}" x-cloak x-transition>
                    <h3 class="font-display text-xl font-bold honey-text-dark mb-5"><x-t ar="تعديل العنوان" en="Edit address" /></h3>
                    @include('account.partials.address-form', [
                        'action' => route('account.addresses.update', $address['id']),
                        'method' => 'PUT',
                        'formId' => (string) $address['id'],
                        'address' => $address,
                        'isFirst' => false,
                    ])
                </div>
            </article>
        @empty
            <div x-show="editing !== 'new'" class="card-honey p-10 text-center space-y-3" data-no-reveal>
                <div class="text-6xl float-slow">🗺️</div>
                <p class="font-display text-xl font-bold honey-text-dark"><x-t ar="لا توجد عناوين محفوظة بعد" en="No saved addresses yet" /></p>
                <p class="text-sm text-gray-500"><x-t ar="أضف عنوانك ليُعبّأ تلقائياً في طلباتك القادمة." en="Add your address so it's filled in for your next orders." /></p>
                <button type="button" class="btn-honey !rounded-xl" @click="editing = 'new'"><x-t ar="إضافة عنوان" en="Add address" /></button>
            </div>
        @endforelse
    </div>
@endsection
