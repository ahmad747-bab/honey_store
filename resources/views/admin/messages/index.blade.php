@extends('admin.layout')
@section('title', 'رسايل الزباين')
@section('subtitle', 'زبون كتبلك من «تواصل معنا» بالتطبيق، بتقراها هون وبترد عليه')

@php use App\Services\Admin\AdminMessages; $open = fn (int $id) => route('admin.messages', $query + ['message' => $id]); @endphp

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="message">
    <div class="tabs-row" data-live="tabs">
        <nav class="tabs" aria-label="حالة الرسايل">@foreach (AdminMessages::STATES as $key => $label)<a href="{{ route('admin.messages', $key === 'new' ? [] : ['status' => $key]) }}" data-soft class="tab {{ $filter === $key ? 'on' : '' }}" @if ($filter === $key) aria-current="true" @endif>{{ $label }} <b>{{ $counts[$key] }}</b></a>@endforeach</nav>
    </div>
    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة الرسايل">
            <div data-live="rows">
                @if ($messages->isEmpty())
                    <div class="empty"><x-admin.icon name="messages" :size="34" /><p>{{ $filter === 'new' ? 'ما في رسايل جديدة. لما زبون يكتبلك من التطبيق، بيرن الجرس وبتطلع رسالته هون.' : 'ما في رسايل خالصة.' }}</p></div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">من</th><th scope="col">الموضوع</th></tr></thead>
                        <tbody>@foreach ($messages as $m)
                            <tr data-href="{{ $open($m['id']) }}" data-row="{{ $m['id'] }}" class="{{ $current && $current['id'] === $m['id'] ? 'is-current' : '' }}">
                                <th scope="row"><div class="person"><x-admin.avatar :name="$m['name']" /><div><a href="{{ $open($m['id']) }}" data-soft>{{ $m['name'] }}</a><small>{{ $m['when'] }}</small></div></div></th>
                                <td>{{ $m['subject'] }}<small>{{ $m['type'] }}</small></td>
                            </tr>@endforeach</tbody>
                    </table></div>
                    <x-admin.pages :list="$messages" />
                @endif
            </div>
        </section>
        <section class="card panel" aria-label="الرسالة" data-live="panel">
            @if ($current)
                <div class="panel-in" data-panel="{{ $current['id'] }}">
                    <a href="{{ route('admin.messages', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>
                    <div class="panel-head"><h2>{{ $current['subject'] }}</h2><span class="pill">{{ $current['type'] }}</span></div>
                    <p class="muted">{{ $current['name'] }}، {{ $current['when'] }}، <bdi>{{ $current['ref'] }}</bdi></p>
                    <blockquote class="letter">{{ $current['text'] }}</blockquote>
                    <p class="links">
                        @if ($current['order'])<a href="{{ route('admin.orders', ['order' => $current['order']]) }}" class="ghost">افتح الطلب #{{ $current['order'] }}</a>@endif
                        @if ($current['whatsapp'])<a href="{{ $current['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />واتساب</a>@endif
                        @if ($current['phone'])<a href="tel:{{ $current['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $current['phone'] }}</span></a>@endif
                        <a href="{{ $current['mail'] }}" class="ghost"><span dir="ltr">{{ $current['email'] }}</span></a>
                    </p>
                    @if ($current['reply'])<h3>ردّك <small>{{ $current['replied'] }}</small></h3><blockquote class="letter mine">{{ $current['reply'] }}</blockquote>@endif
                    <form action="{{ route('admin.messages.reply', $current['id']) }}" method="POST" class="do" data-soft data-keep>@csrf
                        <label for="reply">{{ $current['reply'] ? 'رد جديد (بيحل محل اللي فوق)' : 'اكتب الرد' }}</label>
                        <textarea id="reply" name="reply" rows="4" maxlength="1000" required></textarea>
                        <p class="muted">{{ $current['hasApp'] ? 'بيوصله كإشعار بالتطبيق.' : 'هالزبون بلا حساب. احفظ الرد وابعتله ياه بالإيميل.' }}</p>
                        <button type="submit" class="btn">{{ $current['hasApp'] ? 'ابعت الرد' : 'احفظ الرد' }}</button>
                    </form>
                    <form action="{{ route('admin.messages.mark', $current['id']) }}" method="POST" data-soft>@csrf<input type="hidden" name="state" value="{{ $current['state'] === 'new' ? 'done' : 'new' }}"><button type="submit" class="ghost">{{ $current['state'] === 'new' ? 'خلصت، بلا رد' : 'رجّعها للجديدة' }}</button></form>
                </div>
            @elseif ($missing)
                <div class="empty"><p>هالرسالة مو موجودة.</p><a href="{{ route('admin.messages', $query) }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="messages" :size="34" /><p>اختار رسالة لتقراها وترد.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
