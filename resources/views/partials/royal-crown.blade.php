{{-- تاج العرض الملكي (مجموعة SVG): ذهب بلمعة معدنية، لؤلؤ على الرؤوس، وجواهر على شكل خلايا عسل --}}
@php
    $gem = fn ($x, $y, $r) => implode(' ', array_map(fn ($i) => round($x + $r * sin(deg2rad(60 * $i)), 1) . ',' . round($y - $r * cos(deg2rad(60 * $i)), 1), range(0, 5)));
    // الشريط قوس: كل حبة عليه بمكانها من نفس المعادلة
    $band = fn ($x) => 73 + 13 * (1 - (($x - 200) / 64) ** 2);
@endphp
<g class="sh-crown">
    <defs>
        <linearGradient id="crGold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8f4f0a" /><stop offset=".14" stop-color="#eeb02f" /><stop offset=".3" stop-color="#fff2b4" /><stop offset=".46" stop-color="#eda321" /><stop offset=".62" stop-color="#ffe88f" /><stop offset=".84" stop-color="#d98911" /><stop offset="1" stop-color="#804206" /></linearGradient>
        <linearGradient id="crBand" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6f3805" /><stop offset=".2" stop-color="#dc9420" /><stop offset=".36" stop-color="#ffe68c" /><stop offset=".56" stop-color="#d98a14" /><stop offset=".8" stop-color="#b96c0c" /><stop offset="1" stop-color="#5f2f04" /></linearGradient>
        <linearGradient id="crShade" x1="0" x2="0" y1="0" y2="1"><stop offset=".4" stop-color="#a34c02" stop-opacity="0" /><stop offset="1" stop-color="#8a3d02" stop-opacity=".5" /></linearGradient>
        <linearGradient id="crBack" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#b87416" /><stop offset="1" stop-color="#4a2203" /></linearGradient>
        <radialGradient id="crPearl" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#fff" /><stop offset=".5" stop-color="#ffedbd" /><stop offset="1" stop-color="#c98a2b" /></radialGradient>
        <radialGradient id="crGem" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="#ffd27a" /><stop offset=".38" stop-color="#f0650f" /><stop offset="1" stop-color="#7a1405" /></radialGradient>
    </defs>
    {{-- الجهة الخلفية --}}
    <path d="M137 58 142 24C147 36 152 42 160 42C170 40 176 26 180 6C184 26 191 38 200 38C209 38 216 26 220 6C224 26 230 40 240 42C248 42 253 36 258 24L263 58Q200 40 137 58Z" fill="url(#crBack)" />
    <path d="M137 58Q200 38 263 58Q200 84 137 58Z" fill="#3b1902" />
    {{-- الرؤوس --}}
    <path id="crBody" d="M137 60C135 45 130 30 123 18C131 33 139 43 147 45C155 41 159 26 161 8C164 30 171 49 181 52C191 46 197 22 200-8C203 22 209 46 219 52C229 49 236 30 239 8C241 26 245 41 253 45C261 43 269 33 277 18C270 30 265 45 263 60Q200 88 137 60Z" fill="url(#crGold)" stroke="#7d4206" stroke-width="1.2" stroke-linejoin="round" />
    <path d="M137 60C135 45 130 30 123 18C131 33 139 43 147 45C155 41 159 26 161 8C164 30 171 49 181 52C191 46 197 22 200-8C203 22 209 46 219 52C229 49 236 30 239 8C241 26 245 41 253 45C261 43 269 33 277 18C270 30 265 45 263 60Q200 88 137 60Z" fill="url(#crShade)" />
    <path d="M142 56C141 49 139 44 137 40M147 50C155 48 159 36 161 26C163 38 169 54 181 57C191 52 197 34 200 14C203 34 209 52 219 57C231 54 237 38 239 26C241 36 245 48 253 50" fill="none" stroke="#fff6cf" stroke-width="1.1" stroke-linecap="round" opacity=".85" />
    {{-- الشريط --}}
    <path d="M136 59Q200 87 264 59L262 80Q200 108 138 80Z" fill="url(#crBand)" stroke="#6a3504" stroke-width="1.2" stroke-linejoin="round" />
    <path d="M137.500 60.500Q200 88 262.500 60.500M139.500 79Q200 106 260.500 79" fill="none" stroke="#fff0b0" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 4.6" />
    @foreach ([[156, 5], [178, 4], [200, 7.5], [222, 4], [244, 5]] as [$x, $r])
        @if ($r === 4)
            <circle cx="{{ $x }}" cy="{{ round($band($x) - 3, 1) }}" r="3.400" fill="url(#crPearl)" />
        @else
            <polygon points="{{ $gem($x, $band($x) - 3, $r) }}" fill="url(#crGem)" stroke="#ffe9a0" stroke-width="1.400" stroke-linejoin="round" />
            <circle cx="{{ $x - $r * .28 }}" cy="{{ round($band($x) - 3 - $r * .38, 1) }}" r="{{ $r * .18 }}" fill="#fff" opacity=".9" />
        @endif
    @endforeach
    {{-- جوهرة الوسط ولؤلؤ الرؤوس --}}
    <polygon points="{{ $gem(200, 47, 9.5) }}" fill="url(#crGem)" stroke="#ffeeb0" stroke-width="1.600" stroke-linejoin="round" />
    <path d="M200 37.500V47L191.800 51.700M200 47 208.200 51.700" fill="none" stroke="#ffe0a0" stroke-width=".7" opacity=".6" />
    <circle cx="197" cy="42.500" r="1.700" fill="#fff" />
    @foreach ([[123, 17, 4.8], [161, 6, 5.2], [200, -11, 7], [239, 6, 5.2], [277, 17, 4.8]] as [$x, $y, $r])
        <circle cx="{{ $x }}" cy="{{ $y }}" r="{{ $r }}" fill="url(#crPearl)" stroke="#a8650f" stroke-width=".8" />
    @endforeach
    {{-- لمعات --}}
    @foreach ([[148, 24, 0], [225, 20, -1.3], [262, 66, -2.2]] as [$x, $y, $delay])
        <path class="sh-glint" style="animation-delay: {{ $delay }}s" d="M{{ $x }} {{ $y - 9 }}Q{{ $x }} {{ $y }} {{ $x + 9 }} {{ $y }}Q{{ $x }} {{ $y }} {{ $x }} {{ $y + 9 }}Q{{ $x }} {{ $y }} {{ $x - 9 }} {{ $y }}Q{{ $x }} {{ $y }} {{ $x }} {{ $y - 9 }}Z" fill="#fffbe6" />
    @endforeach
</g>
