{{-- ما أرسله الزبون عن تحويله. $transfer من AdminOrders::transfer، $order --}}
<div class="box transfer">
    @if ($transfer['state'] === 'again')
        <p><b>ما لقيت تحويله.</b> خبّرناه، وناطرين يبعته من جديد.</p>
    @else
        <p class="box-top"><strong>الزبون حوّل شام كاش</strong><small>{{ $transfer['when'] }}</small></p>
        @if ($transfer['number'])
            <div class="official"><span>رقم العملية</span><strong><bdi>{{ $transfer['number'] }}</bdi></strong><button type="button" class="ghost" data-copy="{{ $transfer['number'] }}">نسخ</button></div>
            @if ($transfer['same'])
                <div class="twice" role="alert">
                    <strong>انتبه: نفس الرقم مبعوت مع طلب تاني</strong>
                    @foreach ($transfer['same'] as $other)
                        <a href="{{ route('admin.orders', ['order' => $other['id']]) }}">الطلب #{{ $other['id'] }}، {{ $other['name'] }}، {{ $other['state'] }}</a>
                    @endforeach
                    <span>أكّد الدفع بس إذا المبلغ اللي وصلك بيغطي الطلبات كلها.</span>
                </div>
            @endif
        @endif
        @if ($transfer['receipt'])
            <a href="{{ $transfer['receipt']['url'] }}" target="_blank" rel="noopener" class="license">
                @if ($transfer['receipt']['image'])<img src="{{ $transfer['receipt']['url'] }}" alt="صورة التحويل" loading="lazy">@endif
                <span class="ghost">افتح صورة التحويل</span>
            </a>
        @endif
    @endif
</div>
