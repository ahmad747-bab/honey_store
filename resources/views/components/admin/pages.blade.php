@props(['list'])
{{-- التنقل بين صفحات القائمة --}}
@if ($list->hasPages())
    <nav class="pages" aria-label="صفحات القائمة">
        @if ($list->previousPageUrl())<a href="{{ $list->previousPageUrl() }}" class="ghost" data-soft>السابق</a>@endif
        <span>صفحة {{ $list->currentPage() }} من {{ $list->lastPage() }}</span>
        @if ($list->nextPageUrl())<a href="{{ $list->nextPageUrl() }}" class="ghost" data-soft>التالي</a>@endif
    </nav>
@endif
