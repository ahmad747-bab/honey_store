{{-- اختيار الخصم: النسبة العادية لنوع النشاط أو نسبة خاصة لهذا الحساب. $account --}}
@php
    use App\Services\Admin\AdminBusiness;
    $effect = $account['effect'];
    $rate = old('rate', $effect['special'] === null ? 'standard' : 'special');
@endphp
<fieldset class="rate">
    <legend>خصم هالحساب</legend>
    <div class="kinds">
        <label><input type="radio" name="rate" value="standard" @checked($rate === 'standard')><span><b>{{ $effect['standard'] }}%</b><small>النسبة العادية لنوع حسابه</small></span></label>
        <label><input type="radio" name="rate" value="special" @checked($rate === 'special')><span><b>نسبة خاصة</b><small>إلو لحاله، إنت بتحددها</small></span></label>
    </div>
    <label class="rate-own"><span>النسبة الخاصة، من 0 لـ {{ AdminBusiness::MAX_PERCENT }}</span><span class="rate-box"><x-admin.number name="percent" inputmode="numeric" maxlength="2" :value="old('percent', $effect['special'])" /><b aria-hidden="true">%</b></span></label>
</fieldset>
<div data-preview-box aria-live="polite">@include('admin.business.effect', ['now' => $account['state'] === 'approved'])</div>
