{{-- الشريط السفلي العائم الموحّد (يتطلب متجر السلة من head-assets) --}}
@php
    $items = [
        ['url' => url('/'), 'active' => request()->is('/'), 'icon' => '🏡', 'ar' => 'الرئيسية', 'en' => 'Home'],
        ['url' => url('/honey-types'), 'active' => request()->is('honey-types'), 'icon' => '🍯', 'ar' => 'أنواع العسل', 'en' => 'Honey'],
        ['url' => url('/bee-products'), 'active' => request()->is('bee-products'), 'icon' => '🐝', 'ar' => 'منتجات الخلية', 'en' => 'Hive'],
        ['url' => route('assistant'), 'active' => request()->is('assistant'), 'icon' => '✨', 'ar' => 'المساعد', 'en' => 'Assistant', 'ai' => true],
    ];
@endphp

<nav class="fixed bottom-3 inset-x-0 z-[70] px-3 md:hidden" data-no-reveal>
    <div class="bottom-nav max-w-md mx-auto grid grid-cols-5 gap-1 p-1.5 rounded-2xl text-center">
        @foreach ($items as $item)
            <a href="{{ $item['url'] }}"
               class="rounded-xl px-1 py-1.5 text-honey-900 hover:bg-honey-100 text-[11px] sm:text-xs font-bold {{ $item['active'] ? 'is-active' : '' }} {{ ! empty($item['ai']) ? 'nav-ai-tab' : '' }}">
                <span class="nav-icon">{{ $item['icon'] }}</span>
                <span x-text="lang === 'ar' ? @js($item['ar']) : @js($item['en'])">{{ app()->getLocale() === 'en' ? $item['en'] : $item['ar'] }}</span>
            </a>
        @endforeach

        <button type="button"
                @click="$store.cart.open()"
                class="relative rounded-xl px-1 py-1.5 text-honey-900 hover:bg-honey-100 text-[11px] sm:text-xs font-bold">
            <span class="nav-icon">🛒</span>
            <span x-text="lang === 'ar' ? 'السلة' : 'Cart'">{{ app()->getLocale() === 'en' ? 'Cart' : 'السلة' }}</span>
            <span x-show="$store.cart.count > 0"
                  x-cloak
                  x-text="$store.cart.count"
                  x-effect="$store.cart.count; $el.classList.remove('badge-pop'); void $el.offsetWidth; $el.classList.add('badge-pop')"
                  class="absolute top-0.5 right-1/2 translate-x-6 bg-red-600 text-white text-[10px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center shadow">
            </span>
        </button>
    </div>
</nav>
