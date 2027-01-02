{{--
    الجرس وقائمة التنبيهات (public/js/admin.js). القائمة تتحدّث وحدها، وأي سطر جديد فيها عليه data-ring = رنّة وبطاقة.
--}}
@inject('newsroom', 'App\Services\Admin\AdminNews')
@php
    $news = $newsroom->list(Auth::user());
    $new = count(array_filter($news, fn (array $n) => $n['new']));
@endphp
<div class="bell-box">
    <button type="button" class="bell" id="bell" aria-expanded="false" aria-controls="news"><x-admin.icon name="bell" /><span id="bell-text">التنبيهات</span><b class="bell-count" id="bell-count" {{ $new ? '' : 'hidden' }}>{{ $new }}</b></button>
    <section class="news" id="news" data-read="{{ route('admin.news.read') }}" aria-label="التنبيهات" hidden>
        <div class="news-head"><h2>التنبيهات</h2><button type="button" class="ghost" id="sound" aria-pressed="true">الرنّة شغّالة</button></div>
        <div class="news-list" data-live="news">
            @forelse ($news as $n)
                <a href="{{ $n['url'] }}" class="news-item is-{{ $n['kind'] }} {{ $n['new'] ? 'is-new' : '' }}" data-key="{{ $n['key'] }}" @if ($n['rings']) data-ring="{{ $n['tone'] }}" @endif>
                    <i><x-admin.icon :name="$n['icon']" :size="20" /></i>
                    <span><strong>{{ $n['title'] }}</strong><small>{{ $n['text'] }}</small></span>
                    <time>{{ $n['when'] }}</time>
                </a>
            @empty
                <div class="empty"><x-admin.icon name="bell" :size="30" /><p>ما في تنبيهات بعد.</p></div>
            @endforelse
        </div>
        @include('partials.notify', ['for' => 'admin', 'url' => route('admin.notify', [], false), 'who' => Auth::id()])
        <p class="news-foot">الجرس بيرن للي بدو جوابك: طلب جديد، جواب مورد، تاجر أو صيدلي، ورسالة زبون. ورنّة خفيفة لما المندوب يبلّش التوصيل ولما يسلّم.</p>
    </section>
</div>
