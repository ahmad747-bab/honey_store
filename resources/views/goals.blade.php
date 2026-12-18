@extends('layouts.info')

@section('icon', '🎯')
@section('title'){{ session('locale', 'ar') == 'ar' ? 'أهداف الشركة' : 'Company Goals' }}@endsection

@section('content')
        <ul>
            @if(session('locale', 'ar') == 'ar')
                <li>تقديم منتجات طبيعية عالية الجودة تلبي تطلعات العملاء.</li>
                <li>الحفاظ على أعلى معايير الجودة والسلامة في جميع مراحل الإنتاج.</li>
                <li>تطوير منتجات جديدة مستمدة من خلية النحل بما يواكب احتياجات السوق.</li>
                <li>توسيع شبكة التوزيع داخل سوريا وخارجها.</li>
                <li>بناء علاقة طويلة الأمد مع العملاء تقوم على الثقة والمصداقية.</li>
            @else
                <li>Deliver high-quality natural products meeting customer expectations.</li>
                <li>Maintain the highest quality and safety standards across all production stages.</li>
                <li>Develop new hive products to keep pace with market needs.</li>
                <li>Expand the distribution network inside and outside Syria.</li>
                <li>Build long-term customer relationships based on trust and credibility.</li>
            @endif
        </ul>
@endsection
