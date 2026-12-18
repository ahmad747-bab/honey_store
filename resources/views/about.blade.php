@extends('layouts.info')

@section('icon', '🏛️')
@section('title'){{ session('locale', 'ar') == 'ar' ? 'لمحة عن الشركة' : 'About the Company' }}@endsection

@section('content')
        @if(session('locale', 'ar') == 'ar')
            <p>تأسست عسل إسراء الملكي في دمشق عام 1994، انطلاقًا من شغف حقيقي بعالم النحل. بدأت الفكرة أثناء دراسة مؤسس الشركة للهندسة الزراعية، حيث لفت هذا المجال اهتمامه، فتحول ذلك الشغف إلى مشروع متخصص هدفه تقديم منتجات نحل طبيعية وعالية الجودة.</p>
            <p>على مدار أكثر من ثلاثة عقود، واصلت الشركة تطوير خبراتها في تربية النحل وإنتاج وتسويق منتجات الخلية، مع الالتزام بأعلى معايير الجودة في جميع مراحل الإنتاج، بدءًا من رعاية النحل واختيار المراعي المناسبة، وصولًا إلى التعبئة والتغليف والتوزيع.</p>
            <p>تقدم الشركة مجموعة متكاملة من منتجات خلية النحل، تشمل أنواعًا متعددة من العسل الطبيعي، وغذاء الملكات، وشهد العسل، وشمع النحل، وغبار الطلع، وخبز النحل، والعكبر بمختلف أنواعه، وخل العسل، وسم النحل، بالإضافة إلى كريمات ومنتجات تجميل تعتمد على مكونات طبيعية من خلية النحل، وخلطات غذائية متنوعة لدعم المناعة، وصحة الجهاز التنفسي، والأعصاب، والحيوية العامة.</p>
            <p>وتخدم الشركة مختلف شرائح العملاء من الأفراد، والمحلات التجارية، والصيدليات، وتجار الجملة، مع الحرص على بناء علاقة قائمة على الثقة والجودة والاستمرارية.</p>
        @else
            <p>Esraa Royal Honey was established in Damascus in 1994, out of a true passion for the world of bees. The idea started during the founder's study of agricultural engineering, turning passion into a specialized project aiming to provide natural, high-quality bee products.</p>
            <p>Over more than three decades, the company has continued to develop its expertise in beekeeping and honey production, committed to the highest quality standards from hive care to packaging and distribution.</p>
            <p>The company offers an integrated range of hive products, including various types of natural honey, royal jelly, honeycomb, beeswax, bee pollen, propolis, and health mixtures to support immunity and vitality.</p>
        @endif
@endsection
