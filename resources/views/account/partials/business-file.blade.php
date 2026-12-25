{{-- ملف الحساب التجاري قبل الاعتماد: رسالة المتجر، الرقم الرسمي، والرخصة. $file، $type، $rejected --}}
@php
    [$numberAr, $numberEn] = [
        'pharmacist' => ['رقم القيد بالنقابة', 'Syndicate number'],
        'merchant'   => ['رقم السجل التجاري', 'Commercial register number'],
    ][$type] ?? ['رقم الترخيص أو المرجع', 'License or reference number'];
    $bizErrors = $errors->getBag('business');
@endphp
<section id="business" class="card-honey p-6 sm:p-8 scroll-mt-28" data-no-reveal>
    <h2 class="font-display text-2xl font-bold honey-text-dark mb-1"><x-t ar="ملف حسابك التجاري" en="Your business file" /></h2>
    <p class="text-sm text-gray-500 mb-5">
        @if ($file['unfinished'])
            <x-t ar="كمّل بيانات نشاطك وابعتها، ومنراجعها ونرد عليك." en="Complete your business details and send them. We will review them and reply." />
        @elseif ($file['needsReply'] || $rejected)
            <x-t ar="عدّل المطلوب وابعته، ومنراجعه من جديد." en="Update what is needed and send it. We will review it again." />
        @else
            <x-t ar="ملفك قيد المراجعة. إذا ناقصه شي فيك تكمّله من هون." en="Your file is under review. You can complete it here if anything is missing." />
        @endif
    </p>

    @if ($file['note'])
        <div class="flash {{ $rejected ? 'flash-error' : 'flash-warn' }} mb-5" role="status">
            <span class="text-lg leading-none" aria-hidden="true">{{ $rejected ? '⚠️' : '✉️' }}</span>
            <p class="flex-1"><b><x-t ar="رسالة من المتجر:" en="Message from the store:" /></b> {{ $file['note'] }}</p>
        </div>
    @endif
    @if ($bizErrors->any())
        <div class="flash flash-error mb-5" role="alert"><span class="text-lg leading-none">⚠️</span><ul class="flex-1 space-y-1">@foreach ($bizErrors->all() as $message)<li>{{ $message }}</li>@endforeach</ul></div>
    @endif

    <form method="POST" action="{{ route('account.business.update') }}" enctype="multipart/form-data" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        @csrf
        @if ($file['unfinished'])
            <div class="sm:col-span-2">
                <label for="business_name" class="field-label"><x-t ar="اسم المحل أو الصيدلية" en="Business name" /> <span class="text-red-600">*</span></label>
                <input id="business_name" name="business_name" type="text" maxlength="150" required value="{{ old('business_name') }}" class="field-input">
            </div>
        @endif
        <div>
            <label for="reference_number" class="field-label"><x-t :ar="$numberAr" :en="$numberEn" /> <span class="text-red-600">*</span></label>
            <input id="reference_number" name="reference_number" type="text" maxlength="60" required dir="ltr" value="{{ old('reference_number', $file['referenceNumber']) }}" class="field-input text-start">
        </div>
        <div>
            <label for="license" class="field-label"><x-t ar="صورة الرخصة (PDF أو صورة)" en="License (PDF or image)" /></label>
            <input id="license" name="license" type="file" accept=".pdf,.jpg,.jpeg,.png" class="field-input">
            @if ($file['hasLicense'])<p class="field-hint"><x-t ar="عندنا نسخة. ارفع جديدة إذا بدك تبدّلها." en="We already have a copy. Upload a new one to replace it." /></p>@endif
        </div>
        <div class="sm:col-span-2">
            <label for="biz_message" class="field-label"><x-t ar="رسالة للمتجر (اختياري)" en="Message to the store (optional)" /></label>
            <textarea id="biz_message" name="message" rows="2" maxlength="500" class="field-input">{{ old('message') }}</textarea>
        </div>
        <div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-honey !rounded-xl"><x-t ar="ابعت للمراجعة" en="Send for review" /></button></div>
    </form>
</section>
