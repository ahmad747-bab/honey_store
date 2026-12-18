@extends('layouts.info')

@section('icon', '⭐')
@section('title'){{ session('locale', 'ar') == 'ar' ? 'لماذا عسل إسراء الملكي؟' : 'Why Esraa Royal Honey?' }}@endsection

@section('content')
        <p class="lead">{{ session('locale', 'ar') == 'ar' ? 'لأننا نؤمن أن الجودة الحقيقية تبدأ من خلية النحل.' : 'Because we believe true quality starts from the beehive.' }}</p>
        <ul>
            @if(session('locale', 'ar') == 'ar')
                <li>خبرة تمتد منذ عام 1994 في تربية النحل وإنتاج منتجات خلية النحل.</li>
                <li>منتجات طبيعية يتم إنتاجها بعناية مع الحفاظ على خصائصها.</li>
                <li>مناحل تُنقل إلى مراعي متنوعة لاختيار أفضل مصادر الرحيق.</li>
                <li>تشكيلة متكاملة من منتجات خلية النحل لتلبية مختلف الاحتياجات.</li>
                <li>ثقة آلاف العملاء على مدار أكثر من ثلاثين عامًا من العمل.</li>
            @else
                <li>Experience since 1994 in beekeeping and hive production.</li>
                <li>Natural products produced carefully while preserving properties.</li>
                <li>Apiaries moved to diverse pastures for best nectar sources.</li>
                <li>Comprehensive selection of bee products to meet various needs.</li>
                <li>Trust of thousands of customers over three decades of work.</li>
            @endif
        </ul>
@endsection
