{{-- رأس قسم المندوبين. $list، $waiting --}}
<div class="tabs-row" data-live="tabs">
    <nav class="tabs" aria-label="أقسام المندوبين">
        <a href="{{ route('admin.couriers') }}" class="tab {{ request()->routeIs('admin.couriers') ? 'on' : '' }}">المندوبين <b>{{ $list->count() }}</b></a>
        <a href="{{ route('admin.couriers.areas') }}" class="tab {{ request()->routeIs('admin.couriers.areas') ? 'on' : '' }} {{ $waiting ? 'watch' : '' }}">طلبات بلا مندوب <b>{{ $waiting }}</b></a>
        <a href="{{ route('admin.couriers.fees') }}" class="tab {{ request()->routeIs('admin.couriers.fees') ? 'on' : '' }}">رسوم التوصيل</a>
    </nav>
</div>
