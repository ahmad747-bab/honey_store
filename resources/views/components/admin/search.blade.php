@props(['route', 'value' => '', 'filter' => 'all', 'hint'])
{{-- خانة البحث في رأس الصفحة: تحافظ على التصنيف المختار --}}
<form action="{{ route($route) }}" method="GET" class="search" role="search" data-soft>
    @if ($filter !== 'all')<input type="hidden" name="status" value="{{ $filter }}">@endif
    <label for="q" class="sr">بحث</label>
    <x-admin.icon name="search" :size="20" />
    <input id="q" type="search" name="q" value="{{ $value }}" placeholder="{{ $hint }}" autocomplete="off">
</form>
