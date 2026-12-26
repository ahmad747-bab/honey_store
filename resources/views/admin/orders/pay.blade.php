{{-- شارة الدفع: $payment = cash | waiting | paid | refunded | failed، و $sent: الزبون حوّل وناطر التأكيد --}}
@php [$text, $class] = ['cash' => ['عند الاستلام', ''], 'waiting' => [($sent ?? false) ? 'شام كاش: حوّل، بدها تأكيد' : 'شام كاش: ما وصلت', 'pay-waiting'], 'paid' => ['مدفوع', 'pay-paid'], 'refunded' => ['دفعة مستردة', ''], 'failed' => ['بلا دفع', '']][$payment]; @endphp
<span class="pay {{ $class }}">{{ $text }}</span>
