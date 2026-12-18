{{-- شريط "القطع المختارة" العائم في صفحات المنتجات (داخل عنصر x-data="catalogPage(...)") --}}
<section class="selection-bar-wrap fixed bottom-[92px] left-0 right-0 z-40 pr-3 pl-[96px] sm:px-3"
         x-show="selectedCount > 0"
         x-cloak
         x-transition:enter="transition ease-out duration-300"
         x-transition:enter-start="opacity-0 translate-y-6"
         x-transition:enter-end="opacity-100 translate-y-0"
         x-transition:leave="transition ease-in duration-200"
         x-transition:leave-start="opacity-100 translate-y-0"
         x-transition:leave-end="opacity-0 translate-y-6"
         data-no-reveal>

    <div class="selection-bar max-w-xl mx-auto rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-white">
        <div>
            <p class="text-xs text-honey-200/80"
               x-text="lang === 'ar' ? 'القطع المختارة والمجموع' : 'Selected items and total'">
            </p>
            <p class="font-extrabold text-sm sm:text-base">
                <span x-text="selectedCount"></span>
                —
                <span class="honey-text" x-text="formatPrice(selectedTotal) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')"></span>
            </p>
        </div>

        <button type="button"
                @click="addSelectedToCart()"
                class="btn-honey !py-2.5 !px-5 text-xs sm:text-sm"
                x-text="lang === 'ar' ? 'إضافة إلى السلة' : 'Add to Cart'">
        </button>
    </div>
</section>
