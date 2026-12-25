{{-- رأس قسم الموردين: طلبات التوريد | الموردين. $counts --}}
<div class="tabs-row" data-live="tabs">
    <nav class="tabs" aria-label="أقسام الموردين">
        <a href="{{ route('admin.suppliers') }}" class="tab {{ request()->routeIs('admin.suppliers') ? 'on' : '' }}">طلبات التوريد <b>{{ $counts['all'] }}</b></a>
        <a href="{{ route('admin.suppliers.list') }}" class="tab {{ request()->routeIs('admin.suppliers.list') ? 'on' : '' }}">الموردين وأسعارهم <b>{{ $counts['suppliers'] }}</b></a>
    </nav>
    <div class="tabs">@if ($counts['suppliers'])<a href="{{ route('admin.suppliers.create') }}" class="btn"><x-admin.icon name="plus" :size="18" />طلب توريد جديد</a>@endif</div>
</div>
