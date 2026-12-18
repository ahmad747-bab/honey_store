@extends('layouts.info')

@section('icon', '🌸')
@section('title'){{ session('locale', 'ar') == 'ar' ? 'مهمة الشركة وطريقة العمل' : 'Mission & Workflow' }}@endsection

@section('content')
        @if(session('locale', 'ar') == 'ar')
            <h3>مهمة الشركة:</h3>
            <p>نسعى إلى توفير منتجات طبيعية من خلية النحل تتميز بالجودة والنقاء، من خلال الاهتمام بالنحل ورعايته، واختيار أفضل المراعي، والاعتماد على أساليب إنتاج وتعبئة دقيقة تضمن وصول المنتج إلى المستهلك بأفضل صورة.</p>
            <h3>طريقة العمل:</h3>
            <p>تبدأ رحلتنا بالعناية المستمرة بخلايا النحل ومتابعتها وفق أسس علمية دقيقة، ثم نقلها إلى المراعي الغنية بالأزهار، وتُقطف المنتجات بعناية وتُعبأ بعبوات أنيقة تحمل هوية عسل إسراء الملكي.</p>
        @else
            <h3>Our Mission:</h3>
            <p>We strive to provide natural, high-quality and pure bee products through careful bee care, selecting the best pastures, and relying on precise production and packaging methods.</p>
            <h3>Workflow:</h3>
            <p>Our journey begins with continuous hive care, moving them to floral pastures, harvesting carefully, and packaging them under Esraa Royal Honey identity.</p>
        @endif
@endsection
