{{-- أثر الخصم على الأسعار. $effect من AdminBusiness، أو $message لما النسبة ناقصة أو غلط. $now = هو خصمه الحالي --}}
@if (! $effect)
    <p class="muted">{{ $message }}</p>
@else
    <div class="effect {{ $effect['below'] ? 'is-low' : '' }}">
        @if ($effect['percent'])
            <p><b>{{ ($now ?? false) ? 'خصمه هلأ' : 'بياخد خصم' }} {{ $effect['percent'] }}%</b> على كل المنتجات{{ $effect['special'] === null ? '' : "، خاص فيه. النسبة العادية {$effect['standard']}%" }}.</p>
            @if ($effect['sample'])<p>مثال: {{ $effect['sample']['name'] }} بـ <b>{{ number_format($effect['sample']['to']) }}</b> بدل {{ number_format($effect['sample']['from']) }} ليرة.</p>@endif
        @else
            <p><b>بلا خصم</b>، بيشتري بالسعر العادي متل أي زبون.</p>
        @endif
        @if ($effect['below'])<p class="low"><x-admin.icon name="alert" :size="18" /><span>انتبه، بهالخصم البيع تحت الكلفة بـ {{ \App\Support\Arabic::count($effect['below'], 'حجم', 'حجمين', 'أحجام') }}.</span></p>@endif
    </div>
@endif
