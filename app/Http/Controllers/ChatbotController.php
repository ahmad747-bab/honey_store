<?php

namespace App\Http\Controllers;

use App\Services\Chat\ChatAssistant;
use App\Services\Chat\ReplyVoice;
use App\Services\Store\Contracts\OrderService;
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

    /** صفحة المساعد الكاملة: نفس المحادثة + سلتك + آخر طلب (للمسجّل) */
    public function page(Request $request, OrderService $orders)
    {
        $latestOrder = $request->user() ? ($orders->forUser($request->user(), 1)->items()[0] ?? null) : null;

        return view('assistant', ['latestOrder' => $latestOrder]);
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
            // 🎯 ساعدني اختار: اختيارات الزبون من الأزرار (لمين، لشو، الميزانية)
            'pick'              => ['nullable', 'array'],
            'pick.who'          => ['nullable', 'string', 'in:me,family,kids,gift'],
            'pick.need'         => ['nullable', 'string', 'in:immunity,energy,respiratory,digestion,taste'],
            'pick.budget'       => ['nullable', 'string', 'in:low,mid,high'],
        ]);

        $result = $this->assistant->reply(
            $request->user(),
            trim($validated['message']),
            $validated['history'] ?? [],
            $validated['cart'] ?? [],
            $validated['page'] ?? null,
            $request->has('pick') ? ($validated['pick'] ?? []) : null,
        );

        if ($result === null) {
            Log::error('Chatbot knowledge file is missing or empty (storage/app/chatbot_knowledge.json).');

            return response()->json(['reply' => __('عذراً، ملف معلومات المتجر غير متوفر حالياً.'), 'blocks' => []], 503);
        }

        return response()->json($result);
    }

    /** 🔊 صوت جملة من رد المساعد (mp3 أو wav)؛ 503 إذا ولا خدمة صوت ردّت والمتصفح بيجرب صوته */
    public function voice(Request $request, ReplyVoice $voice)
    {
        $validated = $request->validate(['text' => ['required', 'string', 'max:600'], 'prefetch' => ['nullable', 'boolean']]);
        $prefetch = (bool) ($validated['prefetch'] ?? false);

        // التجهيز المسبق (أول ما يوصل الرد): بيحفظ الصوت حتى تطلع 🔊 فورية، بدون ما يرجّع الصوت
        $audio = $voice->speak($validated['text'], fallback: ! $prefetch);
        if ($prefetch) {
            return response()->noContent($audio === null ? 503 : 204);
        }
        if ($audio === null) {
            return response()->json(['error' => 'voice unavailable'], 503);
        }

        return response($audio[0], 200, ['Content-Type' => $audio[1], 'Cache-Control' => 'private, max-age=86400']);
    }
}
