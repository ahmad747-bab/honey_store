{{-- شارة الدفع: $payment = cash | waiting | paid | refunded | failed --}}
@php [$text, $class] = ['cash' => ['عند الاستلام', ''], 'waiting' => ['شام كاش: ما وصلت', 'pay-waiting'], 'paid' => ['مدفوع', 'pay-paid'], 'refunded' => ['دفعة مستردة', ''], 'failed' => ['بلا دفع', '']][$payment]; @endphp
<span class="pay {{ $class }}">{{ $text }}</span>
