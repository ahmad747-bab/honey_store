{{-- خانة رقم: نص بلوحة أرقام، فتظهر الأرقام 0-9 دائماً مهما كانت لغة ويندوز (admin.js يحوّل ٠-٩) --}}
<input {{ $attributes->merge(['type' => 'text', 'inputmode' => 'decimal', 'data-num' => '', 'pattern' => '[0-9]+([.][0-9]+)?', 'title' => 'اكتب رقم', 'autocomplete' => 'off']) }}>
