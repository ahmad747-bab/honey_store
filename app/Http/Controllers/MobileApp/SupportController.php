<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppSupport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** "تواصل معنا": قنوات المتجر ورسائل الزبائن */
class SupportController extends Controller
{
    public function channels(AppSupport $support): JsonResponse
    {
        return response()->json(['channels' => $support->channels()]);
    }

    public function store(Request $request, AppSupport $support): JsonResponse
    {
        $data = $request->validate([
            'fullName'       => ['required', 'string', 'min:2', 'max:160'],
            'email'          => ['required', 'email', 'max:150'],
            'inquiryType'    => ['required', 'in:general,order_issue,payment_issue,quotation_inquiry,delivery_issue,account_inquiry,complaint_suggestion,other'],
            'orderReference' => ['nullable', 'string', 'max:40'],
            'subject'        => ['required', 'string', 'max:200'],
            'message'        => ['required', 'string', 'max:5000'],
            'idempotencyKey' => ['required', 'string', 'max:100'],
        ]);
        $result = $support->submit($request->user('sanctum'), $data);

        return response()->json($result, $result['duplicate'] ? 200 : 201);
    }
}
