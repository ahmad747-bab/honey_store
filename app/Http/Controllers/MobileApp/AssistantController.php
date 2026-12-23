<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppAssistant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** المساعد داخل التطبيق */
class AssistantController extends Controller
{
    public function message(Request $request, AppAssistant $assistant): JsonResponse
    {
        $data = $request->validate([
            'message'          => ['required', 'string', 'max:1000'],
            'history'          => ['nullable', 'array', 'max:12'],
            'history.*.role'   => ['required_with:history', 'in:user,bot'],
            'history.*.text'   => ['required_with:history', 'string', 'max:4000'],
            // سلة الزائر محفوظة على جهازه؛ سلة المسجّل نقرؤها من السيرفر
            'cart'             => ['nullable', 'array', 'max:50'],
            'cart.*.productId' => ['required_with:cart', 'string'],
            'cart.*.quantity'  => ['required_with:cart', 'integer', 'min:1', 'max:1000'],
            'pick'             => ['nullable', 'array'],
            'pick.who'         => ['nullable', 'in:me,family,kids,gift'],
            'pick.need'        => ['nullable', 'in:immunity,energy,respiratory,digestion,taste'],
            'pick.budget'      => ['nullable', 'in:low,mid,high'],
        ]);

        return response()->json($assistant->reply(
            $request->user('sanctum'), trim($data['message']), $data['history'] ?? [], $data['cart'] ?? [],
            $request->has('pick') ? ($data['pick'] ?? []) : null,
        ));
    }
}
