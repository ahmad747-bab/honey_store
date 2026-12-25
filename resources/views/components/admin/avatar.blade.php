@props(['name'])
{{-- أول حرف من الاسم داخل خلية --}}
<span class="avatar" aria-hidden="true">{{ mb_strtoupper(mb_substr(trim($name), 0, 1)) }}</span>
