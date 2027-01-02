{{-- المندوب ما قدر يسلّم: السبب، وما يقرره المتجر. $order من AdminOrders::find --}}
<div class="owes failed" role="alert"><x-admin.icon name="alert" :size="24" />
    <p><strong>{{ $order['courier'] }} ما قدر يسلّمه</strong>{{ $order['failed']['reason'] }}@if ($order['failed']['note'])، «{{ $order['failed']['note'] }}»@endif<small>{{ $order['failed']['time'] }}. احكي مع الزبون، وبعدها قرّر.</small></p>
</div>
<form action="{{ route('admin.orders.courier', $order['id']) }}" method="POST" class="do" data-soft>
    @csrf<input type="hidden" name="courier" value="{{ $order['courierId'] }}">
    <button type="submit" class="btn big">خلّي {{ $order['courier'] }} يجرّب مرة تانية</button>
    <p class="hint">أو بدّل المندوب من تحت، أو ألغِ الطلب.</p>
</form>
