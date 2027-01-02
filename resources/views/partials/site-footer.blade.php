{{-- الفوتر الموحّد مع قطرات عسل في أعلاه --}}
<footer class="drip-top relative mt-20 bg-honey-950 text-honey-100 pt-16 pb-28 md:pb-10 overflow-hidden" style="--drip-top: var(--cream)">
    <div class="absolute inset-0 honey-banner opacity-60 -z-0"></div>
    <div class="relative max-w-6xl mx-auto px-4 grid gap-10 sm:grid-cols-3 text-center sm:text-start">
        <div class="space-y-3">
            <p class="font-display text-2xl font-bold honey-text" x-text="lang === 'ar' ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'">عسل إسراء الملكي</p>
            <p class="text-sm text-honey-200/80 leading-relaxed"
               x-text="lang === 'ar' ? 'منذ عام 1994 نقدّم أنقى منتجات العسل وخلية النحل الطبيعية من دمشق.' : 'Since 1994, bringing you the purest natural honey and beehive products from Damascus.'"></p>
        </div>

        <div class="space-y-2 text-sm">
            <p class="font-bold text-honey-300 mb-3" x-text="lang === 'ar' ? 'روابط سريعة' : 'Quick Links'">روابط سريعة</p>
            <div class="grid grid-cols-2 gap-2">
                <a href="{{ url('/honey-types') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'أنواع العسل' : 'Honey Types'"></a>
                <a href="{{ route('offers') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'العروض' : 'Offers'"></a>
                <a href="{{ url('/bee-products') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'منتجات الخلية' : 'Bee Products'"></a>
                <a href="{{ url('/about') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'من نحن' : 'About'"></a>
                <a href="{{ url('/vision') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'رؤيتنا' : 'Vision'"></a>
                <a href="{{ url('/mission') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'رسالتنا' : 'Mission'"></a>
                <a href="{{ url('/why') }}" class="hover:text-honey-300 transition" x-text="lang === 'ar' ? 'لماذا نحن' : 'Why Us'"></a>
            </div>
        </div>

        <div class="space-y-3 text-sm">
            <p class="font-bold text-honey-300" x-text="lang === 'ar' ? 'اطلب الآن' : 'Order Now'">اطلب الآن</p>
            <a href="https://wa.me/{{ config('services.whatsapp.phone') }}" target="_blank" rel="noopener"
               class="btn-honey !py-2.5 !px-5 text-sm">
                <span>💬</span>
                <span x-text="lang === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'">تواصل عبر واتساب</span>
            </a>
        </div>
    </div>

    <nav class="relative mt-12 flex flex-wrap justify-center gap-4 text-sm text-honey-200/80" :aria-label="lang === 'ar' ? 'سياسات المتجر' : 'Store policies'">
        <a href="{{ route('privacy') }}" class="hover:text-honey-300 transition"><x-t ar="سياسة الخصوصية" en="Privacy policy" /></a>
        <a href="{{ route('terms') }}" class="hover:text-honey-300 transition"><x-t ar="شروط الاستخدام والبيع" en="Terms of use and sale" /></a>
        <a href="{{ route('returns') }}" class="hover:text-honey-300 transition"><x-t ar="الإلغاء والإرجاع" en="Cancellation and returns" /></a>
    </nav>

    <p class="relative mt-4 text-center text-xs text-honey-200/60"
       x-text="lang === 'ar' ? 'جميع الحقوق محفوظة © عسل إسراء الملكي {{ date('Y') }}' : 'All Rights Reserved © Esraa Royal Honey {{ date('Y') }}'"></p>
</footer>
