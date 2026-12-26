{{-- ملف حساب تجاري كامل، وبعده القرار. $account من AdminBusiness::find، $query --}}
@php
    use App\Services\Admin\AdminBusiness;
    use App\Support\Arabic;
    $can = fn (string $what) => in_array($what, $account['can'], true);
@endphp
<div class="panel-in" data-panel="{{ $account['id'] }}">
    <a href="{{ route('admin.business', $query) }}" class="ghost back" data-soft><x-admin.icon name="back" :size="18" />رجوع للقائمة</a>

    <div class="panel-head">
        <x-admin.avatar :name="$account['business']" /><h2>{{ $account['business'] }}</h2>
        <span class="pill ac-{{ $account['state'] }}">{{ $account['stateText'] }}</span>
    </div>

    @if ($account['state'] === 'info')<p class="said"><b>طلبت منه:</b> {{ $account['note'] }}</p>@endif
    @if ($account['state'] === 'rejected' && $account['note'])<p class="said"><b>السبب الظاهر عنده:</b> {{ $account['note'] }}</p>@endif

    <div class="official">
        <span>{{ $account['label'] }}</span>
        @if ($account['number'])
            <strong><bdi>{{ $account['number'] }}</bdi></strong>
            <button type="button" class="ghost" data-copy="{{ $account['number'] }}">نسخ</button>
        @else
            <strong class="none">ما كتبه</strong>
        @endif
    </div>

    <ul class="checks" aria-label="نقاط المراجعة">
        @foreach ($account['checks'] as $check)
            <li class="is-{{ $check['level'] }}"><x-admin.icon :name="$check['level'] === 'ok' ? 'done' : 'alert'" :size="18" /><span>{{ $check['text'] }} @isset($check['link'])<a href="{{ route('admin.business', ['account' => $check['link']]) }}" data-soft>شوف الحساب</a>@endisset</span></li>
        @endforeach
    </ul>

    @if ($account['license'])
        <a href="{{ $account['license']['url'] }}" target="_blank" rel="noopener" class="license">
            @if ($account['license']['image'])<img src="{{ $account['license']['url'] }}" alt="صورة الرخصة" loading="lazy">@endif
            <span class="ghost">افتح الرخصة بصفحة كاملة</span>
        </a>
    @endif

    <div class="box">
        <p class="box-top"><strong>{{ $account['person'] }}</strong><span class="tag">{{ $account['type'] }}</span></p>
        @if ($account['activity'])<p>النشاط: {{ $account['activity'] }}</p>@endif
        <p><bdi>{{ $account['email'] }}</bdi>@if ($account['verified'])<small class="fine"> (البريد مؤكَّد)</small>@endif</p>
        @if ($account['address'])<p>{{ $account['address'] }}</p>@endif
        @if ($account['extra'])<p>{{ $account['extra'] }}</p>@endif
        <p class="links">
            @if ($account['phone'])<a href="tel:{{ $account['phone'] }}" class="ghost"><x-admin.icon name="phone" :size="18" /><span dir="ltr">{{ $account['phone'] }}</span></a>@endif
            @if ($account['whatsapp'])<a href="{{ $account['whatsapp'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />واتساب</a>@endif
        </p>
    </div>

    <dl class="facts">
        <div><dt>سجّل بتاريخ</dt><dd>{{ $account['joined'] }}، من {{ $account['source'] }}</dd></div>
        <div><dt>طلباته</dt><dd>@if ($account['orders']['count']){{ Arabic::count($account['orders']['count'], 'طلب', 'طلبين', 'طلبات') }} بـ {{ number_format($account['orders']['total']) }} ليرة @else ما طلب لسا @endif</dd></div>
        @if ($account['orders']['last'])<div><dt>آخر طلب</dt><dd>{{ $account['orders']['last'] }}@if ($account['orders']['cancelled'])، ملغى {{ $account['orders']['cancelled'] }}@endif</dd></div>@endif
        @if ($account['orders']['count'])<div><dt></dt><dd><a href="{{ route('admin.orders', ['q' => $account['phone']]) }}">شوف طلباته</a></dd></div>@endif
    </dl>

    @if ($account['state'] === 'approved')
        @include('admin.business.effect', ['effect' => $account['effect'], 'now' => true])
        <details class="hold" @if ($errors->hasAny(['rate', 'percent'])) open @endif>
            <summary>غيّر خصمه</summary>
            <form action="{{ route('admin.business.discount', $account['id']) }}" method="POST" class="do" data-soft data-keep data-preview="{{ route('admin.business.price', $account['id']) }}">
                @csrf<input type="hidden" name="seen" value="{{ $account['seen'] }}">
                @include('admin.business.rate')
                <p class="muted">بيمشي على طلباته الجديدة. القديمة بتبقى بأسعارها.</p>
                <button type="submit" class="btn">احفظ الخصم</button>
            </form>
        </details>
    @endif

    @if ($can('approve'))
        <form action="{{ route('admin.business.decide', $account['id']) }}" method="POST" class="do" data-soft data-keep data-preview="{{ route('admin.business.price', $account['id']) }}">
            @csrf<input type="hidden" name="seen" value="{{ $account['seen'] }}"><input type="hidden" name="decision" value="approve">
            @include('admin.business.rate')
            <label class="choice"><input type="checkbox" name="checked" value="1" required> {{ $account['number'] ? "راجعت {$account['label']} وتأكدت منه" : 'موافق بلا رقم رسمي، على مسؤوليتي' }}</label>
            <button type="submit" class="btn big">اعتمد الحساب</button>
        </form>
    @endif

    @if ($can('ask'))
        <details class="hold">
            <summary>اطلب منه معلومة</summary>
            <form action="{{ route('admin.business.decide', $account['id']) }}" method="POST" class="do" data-soft>
                @csrf<input type="hidden" name="seen" value="{{ $account['seen'] }}"><input type="hidden" name="decision" value="ask">
                <label for="ask-note">شو ناقص؟ رسالتك بتظهر بحسابه</label>
                <textarea id="ask-note" name="note" rows="3" maxlength="500" required>{{ $account['number'] ? ($account['license'] ? '' : 'ابعتلنا صورة واضحة عن الرخصة.') : "ابعتلنا {$account['label']} وصورة واضحة عن الرخصة." }}</textarea>
                <button type="submit" class="ghost">ابعت الطلب</button>
            </form>
        </details>
    @endif

    @if ($can('reject'))
        <details class="hold cancel">
            <summary>ما بدي أعتمده</summary>
            <form action="{{ route('admin.business.decide', $account['id']) }}" method="POST" class="do" data-soft>
                @csrf<input type="hidden" name="seen" value="{{ $account['seen'] }}"><input type="hidden" name="decision" value="reject">
                <fieldset><legend>شو السبب؟ بيظهر عنده</legend>
                    @foreach (AdminBusiness::REJECT_REASONS as $reason)<label class="choice"><input type="radio" name="reason" value="{{ $reason }}" required> {{ $reason }}</label>@endforeach
                </fieldset>
                <label for="reject-note">توضيح إضافي (اختياري)</label>
                <textarea id="reject-note" name="note" rows="2" maxlength="400"></textarea>
                <button type="submit" class="ghost danger">ارفض الطلب</button>
            </form>
        </details>
    @endif

    @if ($can('withdraw'))
        <details class="hold cancel">
            <summary>سحب الاعتماد</summary>
            <form action="{{ route('admin.business.decide', $account['id']) }}" method="POST" class="do" data-soft>
                @csrf<input type="hidden" name="seen" value="{{ $account['seen'] }}"><input type="hidden" name="decision" value="withdraw">
                <label for="withdraw-note">ليش عم تسحبه؟ السبب بيظهر عنده</label>
                <textarea id="withdraw-note" name="note" rows="2" maxlength="500" required></textarea>
                <button type="submit" class="ghost danger">اسحب الاعتماد ورجّع أسعاره عادية</button>
            </form>
        </details>
    @endif

    <details class="history">
        <summary>سجل الحساب</summary>
        <ul>@foreach ($account['history'] as $line)<li><b>{{ $line['text'] }}</b> <span>{{ $line['at'] }}</span>@if ($line['note'])<small>{{ $line['note'] }}</small>@endif</li>@endforeach</ul>
    </details>
</div>
