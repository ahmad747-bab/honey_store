{{--
    شريط رفيع تحت الهيدر يوصل لصفحة العروض. للموبايل والتابلت فقط: رابط العروض بالهيدر يظهر على الشاشات الكبيرة.
    $offerBar من StoreController: percent (أعلى خصم)، limited (في عرض له موعد نهاية)، أو null بلا عروض. التنسيق في head-assets.
--}}
@if (! empty($offerBar))
    <a href="{{ route('offers') }}" class="offer-bar" data-offer-bar data-no-reveal>
        <span class="offer-bar-text">
            <span aria-hidden="true">🔥</span>
            <x-t :ar="($offerBar['limited'] ? 'عروض لفترة محدودة' : 'عروض مستمرة') . '، خصم حتى ' . $offerBar['percent'] . '%'"
                 :en="($offerBar['limited'] ? 'Limited-time offers' : 'Ongoing offers') . ', up to ' . $offerBar['percent'] . '% off'" />
        </span>
        <span class="offer-bar-go">
            <x-t ar="شوف العروض" en="See offers" />
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M15 5l-7 7 7 7"></path></svg>
        </span>
    </a>
@endif
