<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChatbotController extends Controller
{
    public function sendMessage(Request $request)
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:1000'],
        ]);

        $possiblePaths = [
            storage_path('app/chatbot_knowledge.json'),
            storage_path('app/private/chatbot_knowledge.json'),
        ];

        $foundPath = null;
        foreach ($possiblePaths as $path) {
            if (is_file($path) && is_readable($path)) {
                $foundPath = $path;
                break;
            }
        }

        if (! $foundPath) {
            return response()->json([
                'reply' => 'عذراً، ملف معلومات المتجر غير متوفر حالياً.',
            ], 404);
        }

        $rawJson = file_get_contents($foundPath);

        if ($rawJson === false || trim($rawJson) === '') {
            return response()->json([
                'reply' => 'عذراً، تعذر قراءة بيانات المتجر حالياً.',
            ], 500);
        }

        $decoded = json_decode($rawJson, true);
        $compactKnowledge = is_array($decoded)
            ? json_encode($decoded, JSON_UNESCAPED_UNICODE)
            : preg_replace('/\s+/', ' ', $rawJson);

        // ضغط آمن لتقليل استهلاك التوكنات بالدقيقة وتجنب rate limit
        $maxKnowledgeChars = 9000;
        if (mb_strlen((string) $compactKnowledge, 'UTF-8') > $maxKnowledgeChars) {
            $compactKnowledge = mb_substr((string) $compactKnowledge, 0, $maxKnowledgeChars, 'UTF-8') . '...';
        }

        $systemPrompt = "أنت مساعد ذكي لمتجر عسل. التزم بالقواعد التالية بدقة:\n"
            . "1. أجب فقط بناءً على المعلومات الموجودة في بيانات المتجر المرفقة أدناه.\n"
            . "2. لا تخترع أسعاراً أو منتجات أو مواعيد توصيل أو معلومات غير مذكورة.\n"
            . "3. إذا لم تجد المعلومة في البيانات المرفقة، قل بوضوح إن هذه المعلومة غير متوفرة حالياً في بيانات المتجر.\n"
            . "4. عند الحديث عن الطلب أو التوفر أو التوصيل، وضح أن المتجر يستقبل الطلبات، وتقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصول الطلب.\n"
            . "5. أجب باللغة العربية بأسلوب واضح ومختصر ومفيد بدون استخدام علامات النجمة **.\n\n"
            . "بيانات المتجر:\n" . $compactKnowledge;

        $apiKey = config('services.groq.key');
        $model = config('services.groq.model', 'qwen/qwen3.8-27b');

        if (! $apiKey) {
            return response()->json([
                'reply' => 'مفتاح Groq API غير مضبوط في ملف الإعدادات.',
            ], 500);
        }

        try {
            $response = Http::withToken($apiKey)
                ->connectTimeout(12)
                ->timeout(25)
                ->retry(2, 600, function ($exception, $request) {
                    return $request->response() && in_array($request->response()->status(), [429, 500, 502, 503], true);
                }, throw: false)
                ->post('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'temperature' => 0.3,
                    'max_tokens' => 350,
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => $systemPrompt,
                        ],
                        [
                            'role' => 'user',
                            'content' => $validated['message'],
                        ],
                    ],
                ]);

            if ($response->failed()) {
                Log::warning('Groq chat completions failed', [
                    'model' => $model,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                if ($response->status() === 429) {
                    return response()->json([
                        'reply' => 'الخدمة مضغوطة حالياً، انتظر ثوانٍ قليلة ثم أعد المحاولة.',
                    ], 429);
                }

                return response()->json([
                    'reply' => 'حدث خطأ أثناء التواصل مع خدمة المساعد الذكي.',
                    'status' => $response->status(),
                    'groq_error' => $response->json('error.message') ?? $response->body(),
                ], 500);
            }

            $reply = data_get(
                $response->json(),
                'choices.0.message.content',
                'عذراً، لم أتمكن من توليد رد مناسب الآن.'
            );

            $cleanReply = str_replace('**', '', trim((string) $reply));

            return response()->json([
                'reply' => $cleanReply,
            ]);
        } catch (\Throwable $e) {
            Log::error('Groq chatbot exception: ' . $e->getMessage());

            return response()->json([
                'reply' => 'تعذر الاتصال بالخدمة حالياً، حاول مرة أخرى',
                'exception' => $e->getMessage(),
            ], 500);
        }
    }
}