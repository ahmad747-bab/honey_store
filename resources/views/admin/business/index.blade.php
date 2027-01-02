@extends('admin.layout')
@section('title', 'التجار والصيادلة')
@section('subtitle', 'شوف الملف كامل قبل ما تعتمد أي حساب')

@php
    use App\Services\Admin\AdminBusiness;
    $tabs = ['all' => 'الكل'] + AdminBusiness::STATES;
    $open = fn (int $id) => route('admin.business', $query + ['account' => $id]);
@endphp

@section('tools')
    <x-admin.search route="admin.business" :value="$search" :filter="$filter" hint="اسم النشاط، الشخص، الهاتف أو الرقم الرسمي" />
@endsection

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="account">
    <div class="tabs-row" data-live="tabs">
        <nav class="tabs" aria-label="تصنيف الحسابات">
            @foreach ($tabs as $key => $label)
                <a href="{{ route('admin.business', array_filter(['status' => $key === 'all' ? null : $key, 'q' => $search])) }}" data-soft class="tab {{ $filter === $key ? 'on' : '' }}" @if ($filter === $key) aria-current="true" @endif>{{ $label }} <b>{{ $counts[$key] }}</b></a>
            @endforeach
        </nav>
    </div>

    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة الحسابات">
            <div data-live="rows">
                @if ($search !== '')<p class="found">نتائج البحث عن «{{ $search }}»: {{ $accounts->total() }} <a href="{{ route('admin.business', array_diff_key($query, ['q' => 1, 'page' => 1])) }}" data-soft>إلغاء البحث</a></p>@endif
                @if ($accounts->isEmpty())
                    <div class="empty"><p>ما في حسابات هون.</p></div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">النشاط</th><th scope="col">الحالة</th><th scope="col">الرقم الرسمي</th></tr></thead>
                        <tbody>
                        @foreach ($accounts as $account)
                            <tr data-href="{{ $open($account['id']) }}" data-row="{{ $account['id'] }}" class="{{ $current && $current['id'] === $account['id'] ? 'is-current' : '' }}">
                                <th scope="row"><div class="person"><x-admin.avatar :name="$account['business']" /><div><a href="{{ $open($account['id']) }}" data-soft>{{ $account['business'] }}</a><small>{{ $account['type'] }}، {{ $account['person'] }}</small>@if ($account['special'] !== null)<small class="special">خصم خاص {{ $account['special'] }}%</small>@endif</div></div></th>
                                <td><span class="pill ac-{{ $account['state'] }}">{{ $account['stateText'] }}</span><small>{{ $account['when'] }}</small></td>
                                <td>@if ($account['number'])<bdi>{{ $account['number'] }}</bdi>@else<span class="late">ناقص</span>@endif</td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                    <x-admin.pages :list="$accounts" />
                @endif
            </div>
        </section>

        <section class="card panel" aria-label="ملف الحساب" data-live="panel">
            @if ($current)
                @include('admin.business.panel', ['account' => $current])
            @elseif ($missing)
                <div class="empty"><p>هالحساب مو موجود.</p><a href="{{ route('admin.business', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="business" :size="34" /><p>اختار حساب لتشوف ملفه كامل.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
