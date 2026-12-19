<?php

namespace App\Http\Controllers;

use App\Services\Chat\ChatAssistant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * مساعد المتجر (الويدجت): يستقبل الرسالة + سياق المحادثة والسلة، ويرد بنص + كتل تفاعلية.
 * المنطق كله في ChatAssistant؛ هنا التحقق من شكل الطلب فقط.
 */
class ChatbotController extends Controller
{
    public function __construct(private readonly ChatAssistant $assistant)
    {
    }

    public function sendMessage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message'           => ['required', 'string', 'max:1000'],
            // آخر رسائل المحادثة (لفهم "بدي ياه" و"الحجم الأكبر"...)
            'history'           => ['nullable', 'array', 'max:12'],
            'history.*.role'    => ['required_with:history', 'string', 'in:user,bot'],
            'history.*.text'    => ['required_with:history', 'string', 'max:4000'],
            // السلة في المتصفح: معرّف العبوة والكمية فقط (الأسعار تُحسب من القاعدة)
            'cart'              => ['nullable', 'array', 'max:50'],
            'cart.*.variantId'  => ['required_with:cart', 'integer'],
            'cart.*.qty'        => ['required_with:cart', 'integer', 'min:1', 'max:1000'],
            'page'              => ['nullable', 'string', 'max:200'],
        ]);

        $result = $this->assistant->reply(
            $request->user(),
            trim($validated['message']),
            $validated['history'] ?? [],
            $validated['cart'] ?? [],
            $validated['page'] ?? null,
        );

        if ($result === null) {
            Log::error('Chatbot knowledge file is missing or empty (storage/app/chatbot_knowledge.json).');

            return response()->json(['reply' => __('عذراً، ملف معلومات المتجر غير متوفر حالياً.'), 'blocks' => []], 503);
        }

        return response()->json($result);
    }
}
