{{--
    طبقة نحل طائر للزينة داخل أي عنصر relative.
    الملكة ومشهد الشجار فقط مع ['playful' => true] (الصفحة الرئيسية):
    - نحلة عادية تطير "بظهرها" (للخلف) مثل عادة نحلاتنا 😄
    - الملكة 👑: نحلة بتاج تطير للأمام بهدوء ووراءها لمعة
    - مشهد الشجار: نحلة تطير للخلف وأخرى للأمام فيصطدمان 💥 ويغضبان 💢 ثم يفترقان
--}}
@once
    <svg width="0" height="0" class="absolute" aria-hidden="true">
        <defs>
            <symbol id="bee-symbol" viewBox="0 0 64 50">
                <ellipse class="wing" cx="27" cy="14" rx="10" ry="13" fill="#ffffff" fill-opacity=".8" stroke="#f3d38a" stroke-width="1.5"/>
                <ellipse class="wing" cx="39" cy="15" rx="8.5" ry="11.5" fill="#ffffff" fill-opacity=".7" stroke="#f3d38a" stroke-width="1.5"/>
                <clipPath id="bee-body-clip"><ellipse cx="34" cy="33" rx="19" ry="12.5"/></clipPath>
                <ellipse cx="34" cy="33" rx="19" ry="12.5" fill="#ffc531"/>
                <g clip-path="url(#bee-body-clip)" fill="#3a1a06">
                    <rect x="27" y="18" width="5" height="30"/>
                    <rect x="36" y="18" width="5" height="30"/>
                    <rect x="45" y="18" width="5" height="30"/>
                </g>
                <ellipse cx="34" cy="33" rx="19" ry="12.5" fill="none" stroke="#3a1a06" stroke-width="2"/>
                <circle cx="15" cy="31" r="8" fill="#3a1a06"/>
                <circle cx="12.5" cy="29" r="2" fill="#fff"/>
                <path d="M12 23 Q8 15 4 15 M17 23 Q17 14 13 11" stroke="#3a1a06" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                <path d="M53 33 L60 34" stroke="#3a1a06" stroke-width="3" stroke-linecap="round"/>
            </symbol>
            <linearGradient id="bee-crown-gold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#fff1a8"/>
                <stop offset=".55" stop-color="#ffc531"/>
                <stop offset="1" stop-color="#d98a0c"/>
            </linearGradient>
        </defs>
    </svg>
@endonce
<div class="bees-layer{{ ! empty($playful) ? ' bees-front' : '' }}" aria-hidden="true">
    {{-- نحلة عادية (تطير للخلف) --}}
    <span class="bee bee-1"><svg><use href="#bee-symbol"/></svg></span>
    <span class="bee bee-2"><svg><use href="#bee-symbol"/></svg></span>
    <span class="bee bee-3"><svg><use href="#bee-symbol"/></svg></span>

    @if (! empty($playful))
    {{-- الملكة: تاج صغير مائل على الرأس + لمعة خلفها --}}
    <span class="bee bee-queen">
        <svg viewBox="0 -6 64 56">
            <use href="#bee-symbol" x="0" y="0" width="64" height="50"/>
            <g transform="translate(15 22) rotate(-14) scale(1.3) translate(-15 -22)">
                <path d="M6.5 23 L7.8 12.5 L11.6 17.5 L15 8.5 L18.4 17.5 L22.2 12.5 L23.5 23 Z" fill="url(#bee-crown-gold)" stroke="#a65109" stroke-width="1.1" stroke-linejoin="round"/>
                <rect x="6.5" y="20.5" width="17" height="2.6" rx="1" fill="#e9a20f" stroke="#a65109" stroke-width=".8"/>
                <circle cx="15" cy="8.6" r="1.6" fill="#e11d48"/>
                <circle cx="7.8" cy="12.6" r="1.1" fill="#38bdf8"/>
                <circle cx="22.2" cy="12.6" r="1.1" fill="#38bdf8"/>
            </g>
        </svg>
        <i class="queen-sparkle">✨</i>
    </span>

    {{-- مشهد الشجار --}}
    <span class="bee bee-duo bee-duo-a"><svg><use href="#bee-symbol"/></svg><i class="bee-mad">💢</i></span>
    <span class="bee bee-duo bee-duo-b"><svg><use href="#bee-symbol"/></svg><i class="bee-mad">💢</i></span>
    <i class="bee-boom">💥</i>
    @endif
</div>
