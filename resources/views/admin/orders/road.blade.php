{{-- التوصيل: وين صار المندوب، وإرسال الرابطين (رابطه هو، ورابط التتبّع للزبون). $road من AdminOrders::road --}}
<div class="box road is-{{ $road['at'] }}">
    <p><strong>المندوب {{ $road['name'] }}</strong></p>
    <p class="now"><i aria-hidden="true"></i>{{ $road['now'] }}</p>
    <p class="links">
        <a href="{{ $road['courier'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعت للمندوب رابطه</a>
        <a href="{{ $road['track'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="chat" :size="18" />ابعت للزبون رابط التتبع</a>
        <a href="{{ $road['view'] }}" class="ghost" target="_blank" rel="noopener"><x-admin.icon name="pin" :size="18" />{{ $road['at'] === 'coming' ? 'شوف وين صار' : 'صفحة التتبع' }}</a>
    </p>
    <p class="{{ $road['told'] === [true, true] ? 'rings' : 'muted' }}">@if ($road['told'] === [true, true])<x-admin.icon name="bell" :size="18" />@endif{{ match ($road['told']) {
        [true, true]  => 'المندوب والزبون بيوصلهم كل خبر لحاله على جوالاتهم.',
        [true, false] => 'المندوب بيرن جواله لحاله. الزبون ما فعّل الإشعارات، فابعتله رابط التتبع.',
        [false, true] => 'الزبون بيوصله كل خبر لحاله. المندوب ما فعّل التنبيهات، فابعتله رابطه.',
        default       => 'ولا واحد منهم فعّل التنبيهات لسا، فابعتلهم الرابطين.',
    } }}</p>
    @unless ($road['online'])<p class="hint">الموقع مو مفتوح عالإنترنت هلأ، فالروابط ما بتفتح على جوالاتهم. شغّل start-server.bat وبعدها ابعتهم.</p>@endunless
</div>
