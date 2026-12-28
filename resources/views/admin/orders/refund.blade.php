{{-- طلب ملغى ومصاريه عنا أو قال الزبون إنه حوّلها. $order من AdminOrders::find --}}
@php $owed = $order['refund'] === 'owed'; $amount = number_format($order['total']) . ' ليرة'; @endphp
<div class="owes" role="alert"><x-admin.icon name="wallet" :size="24" />
    <p><strong>{{ $owed ? "رجّع {$amount} لـ{$order['name']}" : "شيّك إذا وصلك {$amount} من {$order['name']}" }}</strong>{{ $owed ? 'الطلب انلغى بعد ما اندفع. رجّعله المبلغ من تطبيق شام كاش، وبعدها اكبس الزر ليوصله خبر.' : 'قال إنه حوّل، وانلغى الطلب قبل ما تتأكد الدفعة. إذا وصل المبلغ رجّعله ياه.' }}</p>
</div>
<form action="{{ route('admin.orders.refund', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="btn big">{{ $owed ? 'رجّعت المبلغ' : 'وصل ورجّعته' }}</button></form>
@if (! $owed)
    <form action="{{ route('admin.orders.payment.missing', $order['id']) }}" method="POST" class="do" data-soft>@csrf<button type="submit" class="ghost danger">ما وصل شي، خبّر الزبون</button></form>
@endif
