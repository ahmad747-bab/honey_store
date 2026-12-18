@extends('layouts.info')

@section('icon', '👁️')
@section('title'){{ session('locale', 'ar') == 'ar' ? 'رؤية الشركة' : 'Company Vision' }}@endsection

@section('content')
        @if(session('locale', 'ar') == 'ar')
            <p>أن تكون عسل إسراء الملكي الاسم الأول الذي يثق به العملاء في مجال منتجات خلية النحل داخل سوريا، وأن توسع حضورها في الأسواق العربية والدولية من خلال تقديم منتجات طبيعية موثوقة تجمع بين الجودة والخبرة والابتكار، مع المحافظة على أصالة المهنة واحترام الطبيعة التي تمنحنا هذا العطاء.</p>
        @else
            <p>To be Esraa Royal Honey the first trusted name for customers in the field of hive products within Syria, and to expand its presence in Arab and international markets by offering reliable natural products combining quality, experience, and innovation.</p>
        @endif
@endsection
