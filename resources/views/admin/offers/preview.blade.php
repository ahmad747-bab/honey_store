{{-- نتيجة الحاسبة. $plan من AdminOffers::preview، أو $message لما النموذج ناقص --}}
@if (! $plan)
    <p class="muted">{{ $message }}</p>
@else
    @if ($plan['max'] !== null)
        <p class="max {{ $plan['loss'] ? 'is-bad' : '' }}">@if ($plan['max'])أعلى حسم بلا خسارة <button type="button" class="link" @click="value = '{{ $plan['max'] }}'; $nextTick(() => $root.dispatchEvent(new Event('change', { bubbles: true })))"><bdi>{{ $plan['max'] }}%</bdi></button>@else ما فيك تعمل حسم هون بلا خسارة @endif</p>
    @endif
    @include('admin.offers.math', ['rows' => $plan['rows'], 'names' => count(array_unique(array_column($plan['rows'], 'name'))) > 1])
    @if ($plan['times'] && $plan['times'] > 1 && ! $plan['loss'])<p class="said">لتربح نفس ربحك بلا عرض، لازم تبيع <b>×{{ $plan["times"] }}</b> من الكمية.</p>@endif
    @if ($plan['guess'])<p class="muted">الكلفة تقديرية لبعض الأحجام. اكتب الكلفة الحقيقية من صفحة المنتج ليصير الحساب دقيق.</p>@endif
    @foreach ($plan['notes'] as $note)<p class="said">{{ $note }}</p>@endforeach
    <p class="muted">{{ $plan['from'] ? "بيبدأ {$plan['from']}، " : 'بيبدأ فورًا، ' }}{{ $plan['ends'] ? "وبيخلص {$plan['ends']}" : 'وبيضل لحتى توقفه' }}.</p>
    @if ($plan['loss'])
        <label class="choice loss"><input type="checkbox" name="accept_loss" value="1" required> بعرف إنه {{ $plan['loss'] === 1 ? 'في حجم بينباع' : "في {$plan['loss']} أحجام بتنباع" }} بخسارة وموافق</label>
    @endif
@endif
