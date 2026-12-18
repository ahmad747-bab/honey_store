@extends('layouts.account')

@section('title_ar', 'طلباتي')
@section('title_en', 'My orders')

@php
    $statuses = config('store.order_statuses');
    $payments = config('store.payment_methods');
    $currency = config('store.currency');
    $statusColors = [
        'pending'          => 'bg-amber-100 text-amber-900',
        'confirmed'        => 'bg-sky-100 text-sky-800',
        'preparing'        => 'bg-violet-100 text-violet-800',
        'out_for_delivery' => 'bg-blue-100 text-blue-800',
        'delivered'        => 'bg-emerald-100 text-emerald-800',
        'cancelled'        => 'bg-stone-200 text-stone-700',
    ];
    $steps = [
        ['pending', '📝'], ['confirmed', '✅'], ['preparing', '🍯'], ['out_for_delivery', '🚚'], ['delivered', '🏡'],
    ];
    $paymentStatus = [
        'pending'  => ['بانتظار الدفع', 'Awaiting payment'],
        'paid'     => ['مدفوع', 'Paid'],
        'failed'   => ['ملغى', 'Void'],
        'refunded' => ['مسترد', 'Refunded'],
    ];
    $deliveryStatus = [
        'pending_assignment' => ['بانتظار تعيين مندوب', 'Awaiting courier'],
        'assigned'           => ['تم تعيين مندوب', 'Courier assigned'],
        'picked_up'          => ['استلم المندوب الطلب', 'Picked up'],
        'on_the_way'         => ['في الطريق', 'On the way'],
        'delivered'          => ['تم التسليم', 'Delivered'],
        'failed'             => ['لم يتم التوصيل', 'Not delivered'],
    ];
    $money = fn ($v) => number_format((float) $v);
    $waPhone = config('services.whatsapp.phone');
@endphp

@section('content')
    <div class="flex flex-wrap items-center justify-between gap-3" data-no-reveal>
        <div>
            <h2 class="font-display text-2xl font-bold honey-text-dark"><x-t ar="طلباتي" en="My orders" /></h2>
            <p class="text-sm text-gray-500"><x-t ar="تابع حالة طلباتك، ويمكنك إلغاء الطلب ما دام قيد المراجعة." en="Track your orders. You can cancel an order while it's under review." /></p>
        </div>
        <a href="{{ route('honey-types') }}" class="btn-honey !rounded-xl"><span>🍯</span><x-t ar="طلب جديد" en="New order" /></a>
    </div>

    @forelse ($orders as $order)
        @php
            $st = $statuses[$order->order_status] ?? ['ar' => $order->order_status, 'en' => $order->order_status, 'step' => 0];
            $currentStep = $st['step'];
            $pm = $payments[$order->payment_method] ?? ['ar' => $order->payment_method, 'en' => $order->payment_method];
            $waText = rawurlencode("مرحباً، استفسار عن الطلب رقم #{$order->id}");
        @endphp

        <article class="card-honey overflow-hidden" x-data="{ open: {{ $loop->first ? 'true' : 'false' }} }" data-no-reveal>
            {{-- رأس الطلب --}}
            <button type="button" @click="open = !open" :aria-expanded="open"
                    class="w-full text-start p-5 sm:p-6 flex flex-wrap items-center gap-x-5 gap-y-3 hover:bg-honey-50/40 transition">
                <span class="hex-badge !w-12 !h-12 !text-xl shrink-0">📦</span>
                <div class="flex-1 min-w-[10rem]">
                    <p class="font-display text-xl font-bold honey-text-dark">
                        <x-t ar="طلب" en="Order" /> <span dir="ltr" class="inline-block">#{{ $order->id }}</span>
                    </p>
                    <p class="text-xs text-gray-500" dir="ltr">{{ optional($order->created_at)->format('Y/m/d — H:i') }}</p>
                </div>
                <span class="status-pill {{ $statusColors[$order->order_status] ?? 'bg-stone-100 text-stone-700' }}">
                    <x-t :ar="$st['ar']" :en="$st['en']" />
                </span>
                <div class="text-end">
                    <p class="font-display text-lg font-bold text-honey-800">
                        {{ $money($order->total_price) }} <x-t :ar="$currency['ar']" :en="$currency['en']" class="text-xs font-sans" />
                    </p>
                    <p class="text-xs text-gray-500">
                        <x-t :ar="$order->total_items . ' قطعة'" :en="$order->total_items . ' item(s)'" />
                    </p>
                </div>
                <svg class="w-5 h-5 text-honey-700 transition-transform duration-300 shrink-0" :class="open ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M19 9l-7 7-7-7"/>
                </svg>
            </button>

            <div x-show="open" x-transition:enter="transition ease-out duration-300" x-transition:enter-start="opacity-0 -translate-y-2" x-transition:enter-end="opacity-100 translate-y-0" x-cloak class="border-t border-honey-100">
                <div class="p-5 sm:p-6 space-y-6">

                    {{-- مراحل الطلب --}}
                    @if ($order->order_status === 'cancelled')
                        <div class="flash flash-warn">
                            <span class="text-lg leading-none">🚫</span>
                            <x-t ar="تم إلغاء هذا الطلب وأُعيدت الكميات إلى المخزون." en="This order was cancelled and the items returned to stock." class="flex-1" />
                        </div>
                    @else
                        <ol class="order-steps" aria-label="{{ app()->getLocale() === 'ar' ? 'مراحل الطلب' : 'Order progress' }}">
                            @foreach ($steps as $i => [$key, $icon])
                                @php $n = $i + 1; @endphp
                                <li class="order-step {{ $n <= $currentStep ? 'is-done' : '' }} {{ $n === $currentStep ? 'is-current' : '' }}">
                                    <span class="dot">{{ $icon }}</span>
                                    <x-t :ar="$statuses[$key]['ar']" :en="$statuses[$key]['en']" />
                                </li>
                            @endforeach
                        </ol>
                    @endif

                    {{-- المنتجات --}}
                    <ul class="divide-y divide-honey-100 rounded-2xl border border-honey-100 bg-white/70">
                        @foreach ($order->items as $item)
                            @php
                                $variant = $item->variant;
                                $product = $variant?->product;
                                $img = $variant?->image_url ?: $product?->image_url;
                            @endphp
                            <li class="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
                                @if ($img)
                                    <img src="{{ asset($img) }}" alt="" loading="lazy" class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-honey-100 shrink-0">
                                @else
                                    <span class="w-14 h-14 rounded-xl bg-honey-50 grid place-items-center text-2xl shrink-0">🍯</span>
                                @endif
                                <div class="flex-1 min-w-0">
                                    <p class="font-bold text-gray-800 truncate">
                                        <x-t :ar="$product?->name_ar ?? '—'" :en="$product?->name_en" />
                                    </p>
                                    <p class="text-xs text-gray-500">
                                        <x-t :ar="$variant?->weight_label ?? ''" :en="$variant?->weight_label_en" />
                                        <span class="mx-1">·</span>
                                        <span dir="ltr">{{ $item->quantity }} × {{ $money($item->unit_price) }}</span>
                                    </p>
                                </div>
                                <p class="font-bold text-honey-800 whitespace-nowrap">{{ $money($item->subtotal) }}</p>
                            </li>
                        @endforeach
                        <li class="flex items-center justify-between p-3 sm:p-4 bg-honey-50/60 rounded-b-2xl">
                            <span class="font-bold text-honey-900"><x-t ar="المجموع" en="Total" /></span>
                            <span class="font-display text-xl font-bold honey-text-dark">
                                {{ $money($order->total_price) }} <x-t :ar="$currency['ar']" :en="$currency['en']" class="text-xs font-sans" />
                            </span>
                        </li>
                    </ul>

                    {{-- التوصيل والدفع --}}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div class="rounded-2xl bg-honey-50/60 border border-honey-100 p-4 space-y-1">
                            <p class="text-xs font-bold text-honey-700">📍 <x-t ar="عنوان التوصيل" en="Delivery address" /></p>
                            @if ($order->address)
                                <p class="font-bold text-gray-800">{{ $order->address->label }} — {{ $order->address->city }}</p>
                                <p class="text-gray-600 break-words">{{ $order->address->street_address }}</p>
                            @else
                                <p class="text-gray-500">—</p>
                            @endif
                            @if ($order->delivery)
                                @php $ds = $deliveryStatus[$order->delivery->delivery_status] ?? [$order->delivery->delivery_status, $order->delivery->delivery_status]; @endphp
                                <p class="pt-1 text-xs text-gray-500">🚚 <x-t :ar="$ds[0]" :en="$ds[1]" /></p>
                            @endif
                        </div>
                        <div class="rounded-2xl bg-honey-50/60 border border-honey-100 p-4 space-y-1">
                            <p class="text-xs font-bold text-honey-700">💳 <x-t ar="طريقة الدفع" en="Payment method" /></p>
                            <p class="font-bold text-gray-800"><x-t :ar="$pm['ar']" :en="$pm['en']" /></p>
                            @if ($order->payment)
                                @php $ps = $paymentStatus[$order->payment->status] ?? [$order->payment->status, $order->payment->status]; @endphp
                                <p class="text-xs text-gray-500"><x-t :ar="$ps[0]" :en="$ps[1]" /></p>
                            @endif
                        </div>
                    </div>

                    {{-- الإجراءات --}}
                    <div class="flex flex-wrap items-center justify-end gap-2">
                        <a href="https://wa.me/{{ $waPhone }}?text={{ $waText }}" target="_blank" rel="noopener"
                           class="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-green-500 to-green-700 hover:brightness-110 text-white text-sm font-bold px-4 py-2 shadow-md transition">
                            💬 <x-t ar="استفسار عبر واتساب" en="Ask on WhatsApp" />
                        </a>
                        @if ($order->order_status === 'pending')
                            <form method="POST" action="{{ route('account.orders.cancel', $order) }}"
                                  @submit="if (!confirm(lang === 'ar' ? 'هل تريد إلغاء الطلب #{{ $order->id }}؟' : 'Cancel order #{{ $order->id }}?')) $event.preventDefault()">
                                @csrf
                                <button type="submit" class="rounded-full border border-red-200 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 transition">
                                    <x-t ar="إلغاء الطلب" en="Cancel order" />
                                </button>
                            </form>
                        @endif
                    </div>
                </div>
            </div>
        </article>
    @empty
        <div class="card-honey p-10 sm:p-14 text-center space-y-3" data-no-reveal>
            <div class="text-6xl float-slow">🍯</div>
            <p class="font-display text-2xl font-bold honey-text-dark"><x-t ar="لا توجد طلبات بعد" en="No orders yet" /></p>
            <p class="text-sm text-gray-500"><x-t ar="اختر من أنواع العسل ومنتجات الخلية وسيظهر طلبك هنا." en="Pick from our honey and hive products and your order will appear here." /></p>
            <div class="flex flex-wrap justify-center gap-2 pt-2">
                <a href="{{ route('honey-types') }}" class="btn-honey !rounded-xl"><x-t ar="أنواع العسل" en="Honey types" /></a>
                <a href="{{ route('bee-products') }}" class="rounded-xl border border-honey-300 px-5 py-2.5 text-sm font-bold text-honey-800 hover:bg-honey-50 transition"><x-t ar="منتجات الخلية" en="Hive products" /></a>
            </div>
        </div>
    @endforelse

    @if ($orders->hasPages())
        <nav class="flex items-center justify-center gap-3 text-sm font-bold" data-no-reveal>
            @if ($orders->previousPageUrl())
                <a href="{{ $orders->previousPageUrl() }}" class="rounded-full border border-honey-300 px-4 py-2 text-honey-800 hover:bg-honey-50"><x-t ar="→ الأحدث" en="← Newer" /></a>
            @endif
            <span class="text-gray-500" dir="ltr">{{ $orders->currentPage() }} / {{ $orders->lastPage() }}</span>
            @if ($orders->nextPageUrl())
                <a href="{{ $orders->nextPageUrl() }}" class="rounded-full border border-honey-300 px-4 py-2 text-honey-800 hover:bg-honey-50"><x-t ar="الأقدم ←" en="Older →" /></a>
            @endif
        </nav>
    @endif
@endsection
