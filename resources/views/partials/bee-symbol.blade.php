{{-- رسمة النحلة (مرة واحدة بالصفحة): تُستعمل بـ <svg><use href="#bee-symbol"/></svg> --}}
@once
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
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
