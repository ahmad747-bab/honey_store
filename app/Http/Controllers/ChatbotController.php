<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\RequestException;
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

        $userMessage = trim($validated['message']);
        $decodedKnowledge = $this->loadKnowledge();

        if ($decodedKnowledge === null) {
            return response()->json([
                'reply' => 'عذراً، ملف معلومات المتجر غير متوفر حالياً.',
            ], 404);
        }

        if ($this->isGreeting($userMessage)) {
            $storeName = data_get($decodedKnowledge, 'store_name', 'متجر العسل');

            return response()->json([
                'reply' => "أهلاً بك في {$storeName}! يسعدني مساعدتك بكل رحابة صدر في الاستفسار عن أنواع العسل، منتجات خلية النحل، الأسعار، والتوصيل.",
            ], 200);
        }

        $compactKnowledge = $this->buildRelevantKnowledge($decodedKnowledge, $userMessage, 4200);

        $systemPrompt = "أنت مساعد خدمة عملاء لبق وودود لمتجر عسل إسراء الملكي. التزم بالقواعد التالية بدقة:\n"
            . "1. خاطب الزبون بأسلوب مهذب، ودود، ومباشر على قدر سؤاله تماماً من بيانات المتجر المرفقة فقط.\n"
            . "2. كن مختصراً وواضحاً؛ أجب عن المطلوب مباشرة دون مقدمات طويلة أو تفلسف أو شروحات جانبية غير مطلوبة.\n"
            . "3. إذا سأل الزبون عن الأنواع أو المنتجات المتوفرة، اعرض القائمة كاملة بوضوح وترتيب ولباقة من بيانات المتجر.\n"
            . "4. إذا سأل عن التوصيل أو الطلب أو الدفع، أجب بلطف من المعلومات المتوفرة، ووضّح أن المتجر يستقبل الطلبات وتقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصول الطلب.\n"
            . "5. إذا لم تكن المعلومة مذكورة في بيانات المتجر، اعتذر بلباقة ووضوح وأخبره أنها غير متوفرة حالياً في بيانات المتجر دون اختراع أي معلومات أو أسعار أو مواعيد.\n"
            . "6. اكتب باللغة العربية بأسلوب طبيعي ومحبب للزبائن بدون استخدام علامات النجمة **.\n\n"
            . "بيانات المتجر:\n" . $compactKnowledge;

        $apiKey = config('services.groq.key') ?: env('GROQ_API_KEY');
        $model = config('services.groq.model') ?: env('GROQ_MODEL', 'qwen/qwen3.8-27b');

        if (! $apiKey) {
            return response()->json([
                'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
            ], 200);
        }

        try {
            $response = Http::withToken($apiKey)
                ->connectTimeout(8)
                ->timeout(15)
                ->retry(
                    1,
                    400,
                    function ($exception) {
                        if ($exception instanceof RequestException && $exception->response) {
                            return in_array($exception->response->status(), [429, 500, 502, 503, 504], true);
                        }

                        return true;
                    },
                    throw: false
                )
                ->post('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'temperature' => 0.4,
                    'max_tokens' => 450,
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => $systemPrompt,
                        ],
                        [
                            'role' => 'user',
                            'content' => $userMessage,
                        ],
                    ],
                ]);

            if ($response->failed()) {
                Log::warning('Groq chat completions failed', [
                    'model' => $model,
                    'status' => $response->status(),
                    'body' => mb_substr($response->body(), 0, 800, 'UTF-8'),
                ]);

                return response()->json([
                    'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
                ], 200);
            }

            $reply = data_get(
                $response->json(),
                'choices.0.message.content',
                ''
            );

            $cleanReply = str_replace('**', '', trim((string) $reply));

            if ($cleanReply === '') {
                $cleanReply = $this->buildFallbackReply($decodedKnowledge, $userMessage);
            }

            return response()->json([
                'reply' => $cleanReply,
            ], 200);
        } catch (\Throwable $e) {
            Log::error('Groq chatbot exception: ' . $e->getMessage());

            return response()->json([
                'reply' => $this->buildFallbackReply($decodedKnowledge, $userMessage),
            ], 200);
        }
    }

    private function isGreeting(string $message): bool
    {
        $normalized = mb_strtolower(trim($message), 'UTF-8');
        $greetings = ['مرحبا', 'مرحباً', 'اهلا', 'أهلاً', 'السلام عليكم', 'هاي', 'hi', 'hello'];

        return in_array($normalized, $greetings, true);
    }

    private function loadKnowledge(): ?array
    {
        $possiblePaths = [
            storage_path('app/chatbot_knowledge.json'),
            storage_path('app/private/chatbot_knowledge.json'),
        ];

        foreach ($possiblePaths as $path) {
            if (is_file($path) && is_readable($path)) {
                $rawJson = file_get_contents($path);
                if ($rawJson === false || trim($rawJson) === '') {
                    return null;
                }

                $decoded = json_decode($rawJson, true);
                if (is_array($decoded)) {
                    return $decoded;
                }

                return ['raw_text' => preg_replace('/\s+/', ' ', trim($rawJson))];
            }
        }

        return null;
    }

    private function containsAny(string $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if ($needle !== '' && mb_strpos($haystack, $needle, 0, 'UTF-8') !== false) {
                return true;
            }
        }

        return false;
    }

    private function buildRelevantKnowledge(array $knowledge, string $query, int $maxChars): string
    {
        $lowerQuery = mb_strtolower($query, 'UTF-8');

        $asksCatalog = $this->containsAny($lowerQuery, [
            'أنواع', 'انواع', 'نوع', 'منتجات', 'منتج', 'متوفرة', 'متوفره', 'شو عندكم', 'ايش عندكم', 'قائمة', 'خلية النحل',
        ]);

        $asksShipping = $this->containsAny($lowerQuery, [
            'توصيل', 'شحن', 'طلب', 'اطلب', 'أطلب', 'دفع', 'مدة', 'موعد', 'مواعيد', 'كمية', 'كميات',
        ]);

        $priorityLines = [];

        if ($asksCatalog) {
            $honeyNames = [];
            if (! empty($knowledge['products']) && is_array($knowledge['products'])) {
                foreach ($knowledge['products'] as $product) {
                    if (is_array($product) && ! empty($product['name'])) {
                        $honeyNames[] = trim((string) $product['name']);
                    }
                }
            }
            $honeyNames = array_values(array_unique(array_filter($honeyNames)));
            if (! empty($honeyNames)) {
                $priorityLines[] = 'أنواع العسل الطبيعي (' . count($honeyNames) . '): ' . implode('، ', $honeyNames);
            }

            $hiveNames = [];
            if (! empty($knowledge['bee_hive_products']) && is_array($knowledge['bee_hive_products'])) {
                foreach ($knowledge['bee_hive_products'] as $item) {
                    if (is_array($item) && ! empty($item['name'])) {
                        $hiveNames[] = trim((string) $item['name']);
                    }
                }
            }
            $hiveNames = array_values(array_unique(array_filter($hiveNames)));
            if (! empty($hiveNames)) {
                $priorityLines[] = 'منتجات خلية النحل (' . count($hiveNames) . '): ' . implode('، ', $hiveNames);
            }

            if (! empty($knowledge['standard_sizes'])) {
                $priorityLines[] = 'الأحجام القياسية للعسل: ' . trim((string) $knowledge['standard_sizes']);
            }
        }

        if ($asksShipping) {
            foreach (['order_fulfillment_policy', 'shipping_and_payment', 'faq'] as $sectionKey) {
                if (! empty($knowledge[$sectionKey])) {
                    $sectionJson = is_array($knowledge[$sectionKey])
                        ? json_encode($knowledge[$sectionKey], JSON_UNESCAPED_UNICODE)
                        : (string) $knowledge[$sectionKey];
                    $priorityLines[] = $sectionKey . ': ' . $sectionJson;
                }
            }
        }

        $terms = preg_split('/[\s\p{P}]+/u', $lowerQuery, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $terms = array_values(array_filter($terms, fn ($t) => mb_strlen($t, 'UTF-8') >= 2));

        $scoredItems = [];
        $fallbackItems = [];

        $flatten = function ($node, string $prefix = '') use (&$flatten, &$scoredItems, &$fallbackItems, $terms) {
            if (is_scalar($node) || $node === null) {
                $val = trim((string) $node);
                if ($val === '') {
                    return;
                }

                $line = ($prefix !== '' ? $prefix . ': ' : '') . $val;
                $fallbackItems[] = $line;

                $haystack = mb_strtolower($line, 'UTF-8');
                $score = 0;

                foreach ($terms as $term) {
                    if (mb_strpos($haystack, $term, 0, 'UTF-8') !== false) {
                        $score++;
                    }
                }

                if ($score > 0) {
                    $scoredItems[] = ['score' => $score, 'text' => $line];
                }

                return;
            }

            if (is_array($node)) {
                foreach ($node as $key => $value) {
                    $nextPrefix = $prefix !== '' ? $prefix . ' > ' . (string) $key : (string) $key;
                    $flatten($value, $nextPrefix);
                }
            }
        };

        $flatten($knowledge);

        usort($scoredItems, fn ($a, $b) => $b['score'] <=> $a['score']);

        $selected = [];
        $used = [];

        foreach ($priorityLines as $pLine) {
            if (! isset($used[$pLine])) {
                $selected[] = $pLine;
                $used[$pLine] = true;
            }
        }

        foreach ($scoredItems as $item) {
            if (! isset($used[$item['text']])) {
                $selected[] = $item['text'];
                $used[$item['text']] = true;
            }
        }

        if (! $asksCatalog) {
            foreach ($fallbackItems as $line) {
                if (! isset($used[$line])) {
                    $selected[] = $line;
                    $used[$line] = true;
                }
            }
        }

        $joined = implode("\n", $selected);
        if (mb_strlen($joined, 'UTF-8') > $maxChars) {
            return mb_substr($joined, 0, $maxChars, 'UTF-8') . '...';
        }

        return $joined;
    }

    private function buildFallbackReply(array $knowledge, string $query): string
    {
        $lowerQuery = mb_strtolower($query, 'UTF-8');

        $asksCatalog = $this->containsAny($lowerQuery, [
            'أنواع', 'انواع', 'نوع', 'منتجات', 'منتج', 'متوفرة', 'متوفره', 'شو عندكم', 'ايش عندكم', 'قائمة', 'خلية النحل',
        ]);

        if ($asksCatalog) {
            $honeyNames = [];
            foreach (($knowledge['products'] ?? []) as $product) {
                if (! empty($product['name'])) {
                    $honeyNames[] = trim((string) $product['name']);
                }
            }

            $hiveNames = [];
            foreach (($knowledge['bee_hive_products'] ?? []) as $item) {
                if (! empty($item['name'])) {
                    $hiveNames[] = trim((string) $item['name']);
                }
            }

            $parts = [];
            if (! empty($honeyNames)) {
                $parts[] = "أنواع العسل:\n• " . implode("\n• ", $honeyNames);
            }
            if (! empty($hiveNames)) {
                $parts[] = "منتجات خلية النحل:\n• " . implode("\n• ", $hiveNames);
            }

            if (! empty($parts)) {
                return "أهلاً بك، إليك أبرز ما يتوفر لدينا:\n\n"
                    . implode("\n\n", $parts)
                    . "\n\nيسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.";
            }
        }

        $terms = preg_split('/[\s\p{P}]+/u', $lowerQuery, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $terms = array_values(array_filter($terms, fn ($t) => mb_strlen($t, 'UTF-8') >= 2));

        $matches = [];
        $walk = function ($node) use (&$walk, &$matches, $terms) {
            if (is_scalar($node)) {
                $text = trim((string) $node);
                if ($text === '') {
                    return;
                }
                $lower = mb_strtolower($text, 'UTF-8');
                foreach ($terms as $t) {
                    if (mb_strpos($lower, $t, 0, 'UTF-8') !== false) {
                        $matches[] = $text;
                        break;
                    }
                }

                return;
            }
            if (is_array($node)) {
                foreach ($node as $v) {
                    $walk($v);
                }
            }
        };

        $walk($knowledge);
        $matches = array_values(array_unique($matches));
        $matches = array_slice($matches, 0, 6);

        if (! empty($matches)) {
            $body = "• " . implode("\n• ", $matches);

            return "أهلاً بك، إليك المعلومات المتوفرة لدينا حالياً:\n{$body}\n\nيسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.";
        }

        return 'عذراً، هذه المعلومة غير متوفرة حالياً في بيانات المتجر. يسعدنا استقبال طلبك، وستقوم الشركة بمراجعة الطلب وتأكيد التوفر النهائي وتفاصيل التوصيل بعد وصوله.';
    }
}