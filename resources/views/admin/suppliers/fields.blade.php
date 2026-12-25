{{-- نموذج مورد: جديد ($supplier = null) أو تعديل --}}
@php $id = $supplier['id'] ?? 'new'; $was = fn ($field, $key) => $supplier === null ? old($field) : ($supplier[$key] ?? ''); @endphp
<form action="{{ $action }}" method="POST" class="do" data-soft {{ $supplier ? '' : 'data-fresh' }}>
    @csrf
    <label for="n{{ $id }}">اسم المورد أو المنحلة</label><input id="n{{ $id }}" class="field" name="name" maxlength="120" value="{{ $was('name', 'name') }}" required>
    <div class="pair-in">
        <label>اسم الشخص<input class="field" name="contact_name" maxlength="120" value="{{ $was('contact_name', 'contact') }}"></label>
        <label>رقم الواتساب<input class="field" name="phone" maxlength="20" inputmode="tel" dir="ltr" placeholder="09xxxxxxxx" value="{{ $was('phone', 'phone') }}"></label>
    </div>
    <label for="c{{ $id }}">المدينة</label><input id="c{{ $id }}" class="field" name="city" maxlength="80" value="{{ $was('city', 'city') }}">
    <label for="t{{ $id }}">ملاحظات</label><textarea id="t{{ $id }}" name="notes" rows="2" maxlength="500">{{ $was('notes', 'notes') }}</textarea>
    @if ($supplier)<label class="choice"><input type="checkbox" name="is_active" value="1" @checked($supplier['active'])> منتعامل معه</label>@endif
    <button type="submit" class="{{ $supplier ? 'ghost' : 'btn' }}">{{ $supplier ? 'احفظ' : 'ضيف المورد' }}</button>
</form>
