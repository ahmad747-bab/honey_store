{{--
    زر «نبّهني» (js/notify.js). $for: supplier | courier | admin | customer، $url وين ينحفظ الاشتراك، $who رقم الزبون (أكثر من حساب على نفس الجوال).
    الآيفون يحتاج إضافة الصفحة للشاشة الرئيسية: الخطوات تظهر هنا، إلا إذا أُعطي رابط صفحة التتبّع ($track، أو $trackJs من Alpine) فيُحوَّل إليها.
--}}
@php
    use App\Services\Notify\BrowserPush;
    use Illuminate\Support\HtmlString;
    use Illuminate\Support\Js;

    $customer = $for === 'customer';
    // المورد والمندوب: محكي. الزبون: لغة الموقع، وزر اللغة يبدّلها بلا تحميل
    $t = fn (string $slang, string $ar, string $en) => ! $customer ? $slang
        : new HtmlString('<span x-text="lang === \'ar\' ? ' . e(Js::from($ar)) . ' : ' . e(Js::from($en)) . '">' . e(app()->getLocale() === 'en' ? $en : $ar) . '</span>');
    $title = $t(['supplier' => 'خلّي طلبات المتجر ترن بجوالك', 'admin' => 'خلّيها ترن واللوحة مسكّرة'][$for] ?? 'خلّي الطلبات ترن بجوالك', 'نبّهني بأخبار طلبي', 'Notify me about my order');
    $about = $t($for === 'admin' ? 'إشعار على هالجهاز بكل شي بيرن هون، بس كروم يكون شغّال.' : ($for === 'supplier' ? 'أول ما المتجر يطلب منك شي' : 'أول ما يصير معك طلب') . ' بيجيك تنبيه، ولو الصفحة مسكّرة والجوال مقفول.',
        'يصلك إشعار عند تأكيد طلبك وخروجه ووصول المندوب، حتى لو أغلقت الموقع.', 'A notification when your order is confirmed, leaves and arrives, even with the site closed.');
    $elsewhere = isset($track) || isset($trackJs);
@endphp
@if ($key = BrowserPush::key())
<notify-me class="ntf {{ $class ?? '' }}" data-url="{{ $url }}" data-key="{{ $key }}" data-who="{{ $who ?? '' }}" data-csrf="{{ csrf_token() }}" @if ($customer) data-quiet @endif>
    <span class="ntf-bell" aria-hidden="true"><x-admin.icon name="bell" :size="26" /></span>
    <div class="ntf-words" aria-live="polite">
        <div data-on="off" hidden><strong>{{ $title }}</strong><p>{{ $about }}</p></div>
        <div data-on="wait" hidden><strong>{{ $t('ثواني وبتكون جاهزة', 'لحظات وتكون جاهزة', 'Just a moment') }}</strong><p>{{ $t('إذا سألك الجوال اكبس «سماح».', 'إذا سألك الجوال اضغط «سماح».', 'If your phone asks, tap Allow.') }}</p></div>
        <div data-on="slow" hidden><strong>{{ $t('لسا عم نفعّلها', 'ما زلنا نفعّلها', 'Still working on it') }}</strong><p>{{ $t('النت بطيء شوي. خليك بالصفحة دقيقة.', 'الإنترنت بطيء قليلاً. ابقَ في الصفحة دقيقة.', 'The connection is slow. Stay on this page for a minute.') }}</p></div>
        <div data-on="on" hidden><strong>{{ $t($for === 'admin' ? 'بترن هون ولو اللوحة مسكّرة' : 'التنبيهات شغّالة على هالجوال', 'إشعارات طلبك مفعّلة', 'Order notifications are on') }}</strong></div>
        <div data-on="failed" hidden><strong>{{ $t('ما زبطت، يمكن النت ضعيف', 'لم يتم التفعيل', 'That did not work') }}</strong><p>{{ $t('تأكد من الإنترنت وجرّب كمان مرة.', 'تأكد من الإنترنت ثم حاول مرة أخرى.', 'Check your connection and try again.') }}</p></div>
        <div data-on="blocked" hidden><strong>{{ $t($for === 'admin' ? 'الإشعارات مسكّرة لهالموقع' : 'التنبيهات مسكّرة من إعدادات الجوال', 'الإشعارات مغلقة من إعدادات الجوال', 'Notifications are blocked on this phone') }}</strong>
            @if (! preg_match('/iphone|ipad|android|mobile/i', (string) request()->userAgent()))
                <p>{{ $t('اكبس الرمز اللي جنب عنوان الصفحة فوق، وشغّل «الإشعارات».', 'اضغط الرمز بجانب عنوان الصفحة في الأعلى، وفعّل «الإشعارات».', 'Click the icon next to the page address and allow notifications.') }}</p>
            @elseif (preg_match('/iphone|ipad/i', (string) request()->userAgent()))
                <p>{{ $t('افتح إعدادات الآيفون، بعدها «الإشعارات»، واختار اسم هالصفحة واسمحلها. وارجع لهون.', 'افتح إعدادات الآيفون، ثم «الإشعارات»، واختر اسم هذه الصفحة واسمح لها، ثم عد إلى هنا.', 'Open iPhone Settings, then Notifications, choose this page and allow them. Then come back.') }}</p>
            @else
                {{-- كروم يقول «مسكّرة» بحالتين: الجوال مانع كروم كله (وهي الأكثر، وما بتظهر بأذونات الصفحة)، أو الصفحة وحدها ممنوعة --}}
                <ol>
                    <li><span>{{ $t('كبسة طويلة على أيقونة كروم بشاشة الجوال، واكبس', 'اضغط مطولاً على أيقونة كروم في شاشة الجوال، ثم', 'Press and hold the Chrome icon on your phone, then tap') }} <bdi>ⓘ</bdi> <bdi>App info</bdi></span></li>
                    <li><span>{{ $t('ادخل على «الإشعارات»', 'ادخل إلى «الإشعارات»', 'Open') }} <bdi>Notifications</bdi> {{ $t('وشغّلها.', 'وفعّلها.', 'and turn them on.') }}</span></li>
                    <li><span>{{ $t('ارجع لهون واكبس «فعّل التنبيهات».', 'عد إلى هنا واضغط «فعّل الإشعارات».', 'Come back here and tap “Turn on”.') }}</span></li>
                </ol>
                <p class="ntf-more">{{ $t('شغّالة ولسا هيك؟ اكبس الرمز جنب عنوان الصفحة، بعدها «الأذونات»، وشغّل الإشعارات. وبالتصفح الخفي ما بتشتغل.', 'مفعّلة وما زالت الرسالة؟ اضغط الرمز بجانب عنوان الصفحة، ثم «الأذونات»، وفعّل الإشعارات. ولا تعمل في التصفح الخفي.', 'Already on? Tap the icon next to the page address, then Permissions, and allow notifications. They do not work in Incognito.') }}</p>
            @endif
        </div>
        <div data-on="install" hidden><strong>{{ $title }}</strong>
            @if ($elsewhere)
                <p>{{ $t('', 'على الآيفون يتم تفعيلها من صفحة تتبّع الطلب.', 'On iPhone, turn them on from the order tracking page.') }} <a @isset($trackJs) :href="{{ $trackJs }}" @else href="{{ $track }}" @endisset>{{ $t('', 'افتح صفحة التتبّع', 'Open tracking') }}</a></p>
            @else
                <p>{{ $t('الآيفون بيعطي التنبيهات بعد ما تنضاف الصفحة لشاشته. مرة واحدة بس:', 'يرسل الآيفون الإشعارات بعد إضافة الصفحة إلى شاشته الرئيسية، مرة واحدة فقط:', 'iPhone sends them once this page is on your Home Screen. You only do this once:') }}</p>
                <ol>
                    <li><span>{{ $t('بمتصفح سفاري اكبس زر المشاركة', 'في متصفح سفاري اضغط زر المشاركة', 'In Safari, tap Share') }} <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1673e6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.500M8 7l4-4 4 4M7 10.500H5.500v10h13v-10H17"/></svg></span></li>
                    <li><span>{{ $t('انزل شوي واختار «إضافة إلى الشاشة الرئيسية».', 'انزل قليلاً واختر «إضافة إلى الشاشة الرئيسية».', 'Scroll down and choose “Add to Home Screen”.') }}</span></li>
                    <li><span>{{ $t('افتح الأيقونة الجديدة من شاشتك، واكبس «فعّل التنبيهات».', 'افتح الأيقونة الجديدة من شاشتك، واضغط «فعّل الإشعارات».', 'Open the new icon and tap “Turn on”.') }}</span></li>
                </ol>
            @endif
        </div>
        @unless ($customer)
            <div data-on="insecure" hidden><strong>هالرابط ما بيقدر يعطي تنبيهات</strong><p>افتح الرابط اللي وصلك عالواتساب، لازم يبلّش بـ <bdi>https</bdi>.</p></div>
            <div data-on="unavailable" hidden><strong>هالمتصفح ما بيعطي تنبيهات</strong><p>افتح نفس الرابط بمتصفح كروم وفعّلها من هونيك.</p></div>
        @endunless
    </div>
    <button type="button" class="ntf-go" data-do="start" data-on="off failed" hidden>{{ $t('فعّل التنبيهات', 'فعّل الإشعارات', 'Turn on') }}</button>
    <button type="button" class="ntf-stop" data-do="stop" data-on="on" hidden>{{ $t('وقّفها', 'أوقفها', 'Turn off') }}</button>
</notify-me>
@endif
