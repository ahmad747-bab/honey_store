@extends('admin.layout')
@section('title', 'المندوبين')
@section('subtitle', 'شو مع كل مندوب، وكم الكاش اللي بإيده')

@php $open = fn (int $id) => route('admin.couriers', ['courier' => $id]); $money = fn ($n) => number_format($n); @endphp

@section('content')
<div class="orders {{ $missing ? 'has-order' : '' }}" data-detail="courier">
    @include('admin.couriers.tabs')
    <div class="orders-grid even">
        <section class="card list" aria-label="قائمة المندوبين">
            <div data-live="rows">
                @if ($list->isEmpty())
                    <div class="empty"><x-admin.icon name="couriers" :size="34" /><p>ما في مندوبين لسا.</p></div>
                @else
                    <div class="scroll"><table class="table">
                        <thead><tr><th scope="col">المندوب</th><th scope="col">معه طلبات</th><th scope="col">الكاش</th></tr></thead>
                        <tbody>
                        @foreach ($list as $c)
                            <tr data-href="{{ $open($c['id']) }}" data-row="{{ $c['id'] }}" class="{{ $current && $current['id'] === $c['id'] ? 'is-current' : '' }} {{ $c['active'] ? '' : 'is-off' }}">
                                <th scope="row"><div class="person"><x-admin.avatar :name="$c['name']" /><div><a href="{{ $open($c['id']) }}" data-soft>{{ $c['name'] }}</a><small>{{ $c['active'] ? 'سلّم ' . $c['done'] . ' بآخر شهر' : 'حسابه موقوف' }}</small></div></div></th>
                                <td data-label="معه طلبات"><strong>{{ $c['open'] }}</strong>@if ($c['out'])<small>{{ $c['out'] }} عالطريق</small>@endif</td>
                                <td data-label="الكاش"><strong>{{ $money($c['cash']) }}</strong></td>
                            </tr>
                        @endforeach
                        </tbody>
                    </table></div>
                @endif
            </div>
            <details class="hold add" @if ($list->isEmpty() || ($errors->any() && ! $missing)) open @endif><summary>ضيف مندوب جديد</summary>
                <form action="{{ route('admin.couriers.save') }}" method="POST" class="do" data-soft data-fresh>@csrf
                    <div class="pair-in">
                        <label>اسمه<input class="field" name="name" maxlength="100" value="{{ old('name') }}" required></label>
                        <label>هاتفه<input class="field" name="phone" inputmode="tel" dir="ltr" maxlength="10" pattern="09[0-9]{8}" title="10 أرقام وبيبلش بـ 09" placeholder="09xxxxxxxx" value="{{ old('phone') }}" required></label>
                    </div>
                    <p class="muted">بيتولّد له رابط خاص لحاله، بيشتغل منه بلا حساب.</p>
                    <details @if (old('email')) open @endif><summary>بدو يفوت عالتطبيق كمان؟</summary>
                        <div class="pair-in">
                            <label>إيميله<input type="email" class="field" name="email" dir="ltr" maxlength="150" value="{{ old('email') }}" autocomplete="off"></label>
                            <label>كلمة السر<input class="field" name="password" dir="ltr" minlength="8" maxlength="100" autocomplete="off"></label>
                        </div>
                    </details>
                    <button type="submit" class="btn">ضيف المندوب</button>
                </form>
            </details>
        </section>

        <section class="card panel" aria-label="ملف المندوب" data-live="panel">
            @if ($current)
                <div class="panel-in" data-panel="{{ $current['id'] }}">
                    <a href="{{ route('admin.couriers') }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>
                    <div class="panel-head"><x-admin.avatar :name="$current['name']" /><h2>{{ $current['name'] }}</h2>@unless ($current['active'])<span class="pill bad">موقوف</span>@endunless</div>
                    <p class="links">
                        @if ($current['phone'])<a href="tel:{{ $current['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $current['phone'] }}</span></a>@endif
                        @if ($current['whatsapp'])<a href="{{ $current['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />واتساب</a>@endif
                    </p>
                    @if ($current['active'])
                        <div class="box">
                            <p><strong>رابطه الخاص</strong></p>
                            <p class="muted">منه بيشوف طلباته، وبس يبلّش التوصيل بيصير الزبون يشوفه عالخريطة. الرابط ثابت، بلا حساب ولا كلمة سر.</p>
                            <p class="links">
                                <a href="{{ $current['link']['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعتله ياه بواتساب</a>
                                <button type="button" class="ghost" data-copy="{{ $current['link']['url'] }}">انسخ الرابط</button>
                                <a href="{{ $current['link']['view'] }}" class="ghost" target="_blank" rel="noopener">شوف صفحته</a>
                            </p>
                            @include('admin.notify-state', ['on' => $current['link']['notified'], 'thing' => 'طلب'])
                            @include('admin.suppliers.link-hint', ['who' => 'المندوب', 'reachable' => $current['link']['reachable'], 'online' => $current['link']['online']])
                        </div>
                    @endif

                    <dl class="trio">
                        <div><dt>معه هلأ</dt><dd>{{ $current['open'] }}</dd></div>
                        <div><dt>عالطريق</dt><dd>{{ $current['out'] }}</dd></div>
                        <div><dt>سلّم بآخر شهر</dt><dd>{{ $current['done'] }}</dd></div>
                    </dl>

                    @if ($current['cash'] > 0)
                        <form action="{{ route('admin.couriers.settle', $current['id']) }}" method="POST" class="cash" data-soft>@csrf<input type="hidden" name="seen" value="{{ $current['cash'] }}">
                            <p>الكاش اللي معه<b>{{ $money($current['cash']) }} ليرة</b><small>من {{ count($current['cashOrders']) === 1 ? 'الطلب' : 'الطلبات' }} {{ collect($current['cashOrders'])->map(fn ($o) => "#{$o['id']}")->implode('، ') }}</small></p>
                            <button type="submit" class="btn">استلمتهم منه</button>
                        </form>
                    @endif

                    <h3>طلباته</h3>
                    @if (! $current['orders'])<p class="muted">ما معه طلبات هلأ.</p>@endif
                    @foreach ($current['orders'] as $o)
                        <div class="size">
                            <div class="size-top"><strong><a href="{{ route('admin.orders', ['order' => $o['id']]) }}">#{{ $o['id'] }}</a> {{ $o['name'] }}</strong><span class="pill st-{{ $o['status'] }}">{{ $o['label'] }}</span></div>
                            <p class="muted">{{ $o['area'] }}. {{ $money($o['total']) }} ليرة{{ $o['cash'] ? ' كاش' : '، مو كاش' }}@if ($o['map']). <a href="{{ $o['map'] }}" target="_blank" rel="noopener">شوف وين صار</a>@endif</p>
                            @if (count($available) > 1 || (count($available) === 1 && $available[0]['id'] !== $current['id']))
                                <details class="hold"><summary>انقله لمندوب تاني</summary>
                                    <form action="{{ route('admin.orders.courier', $o['id']) }}" method="POST" class="bar-form" data-soft>@csrf
                                        <label>مين؟<select name="courier" required>@foreach ($available as $c)@if ($c['id'] !== $current['id'])<option value="{{ $c['id'] }}">{{ $c['name'] }} (معه {{ $c['open'] }})</option>@endif @endforeach</select></label>
                                        <button type="submit" class="ghost">انقله</button></form></details>
                            @endif
                        </div>
                    @endforeach

                    @if ($current['handed'])
                        <h3>آخر كاش سلّمه</h3>
                        <ul class="ask-list">@foreach ($current['handed'] as $s)<li><span>{{ $s['when'] }}، {{ \App\Support\Arabic::count($s['orders'], 'طلب', 'طلبين', 'طلبات') }}</span><b>{{ $money($s['amount']) }}</b></li>@endforeach</ul>
                    @endif

                    <details class="hold"><summary>عدّل حسابه</summary>
                        <form action="{{ route('admin.couriers.update', $current['id']) }}" method="POST" class="do" data-soft data-keep>@csrf
                            <div class="pair-in">
                                <label>اسمه<input class="field" name="name" maxlength="100" value="{{ $current['name'] }}" required></label>
                                <label>هاتفه<input class="field" name="phone" inputmode="tel" dir="ltr" maxlength="10" pattern="09[0-9]{8}" title="10 أرقام وبيبلش بـ 09" value="{{ $current['phone'] }}" required></label>
                                @if ($current['login'])<label>إيميله<input class="field" value="{{ $current['email'] }}" dir="ltr" disabled></label>
                                <label>كلمة سر جديدة<input class="field" name="password" dir="ltr" minlength="8" maxlength="100" autocomplete="off" placeholder="اتركها فاضية لتضل نفسها"></label>
                                @else<label>إيميله (إذا بدو التطبيق)<input type="email" class="field" name="email" dir="ltr" maxlength="150" autocomplete="off"></label>
                                <label>كلمة سر للتطبيق<input class="field" name="password" dir="ltr" minlength="8" maxlength="100" autocomplete="off"></label>@endif
                            </div>
                            <label class="choice"><input type="checkbox" name="is_active" value="1" @checked($current['active'])> عم يشتغل معنا</label>
                            <button type="submit" class="ghost">احفظ</button>
                        </form>
                    </details>
                </div>
            @elseif ($missing)
                <div class="empty"><p>هالمندوب مو موجود.</p><a href="{{ route('admin.couriers') }}" class="ghost" data-soft>رجوع للقائمة</a></div>
            @else
                <div class="empty"><x-admin.icon name="couriers" :size="34" /><p>اختار مندوب لتشوف طلباته وتستلم منه الكاش.</p></div>
            @endif
        </section>
    </div>
</div>
@endsection
