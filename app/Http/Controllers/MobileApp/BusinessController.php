<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppBusiness;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** التسجيل المهني (تاجر / صيدلي) ورفع رخصة الصيدلي */
class BusinessController extends Controller
{
    public function __construct(private readonly AppBusiness $business)
    {
    }

    public function application(Request $request): JsonResponse
    {
        return response()->json($this->business->application($request->user()));
    }

    public function submit(Request $request): JsonResponse
    {
        $data = $request->validate([
            'accountType'     => ['required', 'in:merchant,pharmacist'],
            'fullName'        => ['required', 'string', 'min:2', 'max:160'],
            'email'           => ['required', 'email', 'max:150'],
            'phone'           => ['required', 'string', 'max:25'],
            'businessName'    => ['required', 'string', 'min:2', 'max:150'],
            'referenceNumber' => ['required', 'string', 'min:3', 'max:60'],
            'city'            => ['required', Rule::in(array_keys(config('store.cities')))],
            'detailedAddress' => ['required', 'string', 'min:3', 'max:500'],
            'additionalInfo'  => ['nullable', 'string', 'max:1000'],
        ], [
            'referenceNumber.required' => __('الرقم الرسمي مطلوب لمراجعة حسابك.'),
            'referenceNumber.min'      => __('الرقم الرسمي قصير جداً.'),
            'businessName.*'           => __('يرجى إدخال اسم النشاط أو الصيدلية.'),
        ]);

        return response()->json($this->business->submit($request->user(), $data, $request->file('document')), 201);
    }

    public function license(Request $request): JsonResponse
    {
        return response()->json($this->business->license($request->user()));
    }

    public function uploadLicense(Request $request): JsonResponse
    {
        return response()->json($this->business->saveLicense($request->user(), $request->file('document')), 201);
    }
}
