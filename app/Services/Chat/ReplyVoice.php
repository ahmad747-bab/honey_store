<?php

namespace App\Services\Chat;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * صوت المساعد: يحوّل جملة من رد المساعد لصوت طبيعي، حتى تشتغل القراءة بأي متصفح
 * (كروم على ويندوز ما فيه صوت عربي).
 *
 * 1) أصوات مايكروسوفت (edge-tts، أداة بايثون مجانية): صوت أماني السوري، بلا مفتاح ولا حصة.
 * 2) احتياطاً: نماذج Gemini الصوتية (حصتها المجانية ضيقة). النص بيروح لحاله بلا تعليمات، لأنه بيقرأها.
 *
 * كل جملة بتنحفظ بعد أول مرة (storage/app/tts)، فإعادة القراءة فورية.
 */
class ReplyVoice
{
    private const DIR = 'tts';

    /**
     * @param bool $fallback false للتجهيز المسبق: أماني بس، حتى ما ينصرف من حصة Gemini على ردود ما حدا سمعها
     * @return array{0: string, 1: string}|null [الصوت، نوعه]، أو null إذا ولا خدمة ردّت
     */
    public function speak(string $text, bool $fallback = true): ?array
    {
        $text = trim(preg_replace('/\s+/u', ' ', $text) ?? $text);
        if ($text === '') {
            return null;
        }

        $providers = config('services.tts.provider') === 'gemini' ? ['gemini', 'edge'] : ['edge', 'gemini'];
        if (! $fallback) {
            $providers = ['edge'];
        }
        foreach ($providers as $provider) {
            $voice = $this->voiceFor($provider, $text);
            if ($voice === null) {
                continue;
            }
            [$ext, $type] = $provider === 'edge' ? ['mp3', 'audio/mpeg'] : ['wav', 'audio/wav'];
            $path = self::DIR . '/' . sha1($provider . '|' . $voice . '|' . $text) . '.' . $ext;
            $disk = Storage::disk('local');
            if ($disk->exists($path)) {
                return [$disk->get($path), $type];
            }

            $audio = $provider === 'edge' ? $this->edge($text, $voice) : $this->gemini($text, $voice);
            if ($audio !== null) {
                $disk->put($path, $audio);

                return [$audio, $type];
            }
        }

        return null;
    }

    private function voiceFor(string $provider, string $text): ?string
    {
        if ($provider === 'gemini') {
            return config('services.tts.key') ? (string) config('services.tts.voice') : null;
        }
        $arabic = preg_match_all('/\p{Arabic}/u', $text) >= preg_match_all('/[A-Za-z]/', $text);

        return (string) config($arabic ? 'services.tts.edge_voice' : 'services.tts.edge_voice_en') ?: null;
    }

    /** أصوات مايكروسوفت عبر edge-tts: النص بملف (حتى ما يخرب العربي بسطر الأوامر على ويندوز) */
    private function edge(string $text, string $voice): ?string
    {
        $dir = storage_path('app/tts-tmp');
        if (! is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $id = Str::random(16);
        $in = $dir . DIRECTORY_SEPARATOR . $id . '.txt';
        $out = $dir . DIRECTORY_SEPARATOR . $id . '.mp3';
        file_put_contents($in, $text);

        try {
            [$exit, $error] = $this->run([
                (string) config('services.tts.python'), '-m', 'edge_tts', '--voice', $voice, '--file', $in, '--write-media', $out,
            ]);
            $audio = $exit === 0 && is_file($out) && filesize($out) > 0 ? file_get_contents($out) : null;
            if ($audio === null) {
                Log::warning('Chatbot voice (edge) failed', ['exit' => $exit, 'error' => mb_substr($error, -800, null, 'UTF-8')]);
            }

            return $audio ?: null;
        } catch (\Throwable $e) {
            Log::warning('Chatbot voice (edge) exception: ' . $e->getMessage());

            return null;
        } finally {
            @unlink($in);
            @unlink($out);
        }
    }

    /**
     * تشغيل الأداة مباشرة بـ proc_open: تحت Apache على ويندوز أسرع بـ 3-4 ثواني من Process (Symfony).
     * المخرجات لملف حتى ما يعلق الأنبوب، والطلب نفسه محدود بوقت PHP.
     *
     * @return array{0: int, 1: string} [رمز الخروج، رسالة الخطأ]
     */
    protected function run(array $command): array
    {
        $errFile = storage_path('app/tts-tmp/' . Str::random(12) . '.err');
        $proc = proc_open($command, [0 => ['pipe', 'r'], 1 => ['file', $errFile, 'a'], 2 => ['file', $errFile, 'a']], $pipes);
        if (! is_resource($proc)) {
            return [-1, 'proc_open failed'];
        }
        fclose($pipes[0]);
        $exit = proc_close($proc);
        $error = (string) @file_get_contents($errFile);
        @unlink($errFile);

        return [$exit, $error];
    }

    private function gemini(string $text, string $voice): ?string
    {
        try {
            $response = Http::withHeaders(['x-goog-api-key' => (string) config('services.tts.key')])
                ->connectTimeout(8)
                ->timeout(40)
                ->post(rtrim((string) config('services.tts.url'), '/') . '/' . config('services.tts.model') . ':generateContent', [
                    'contents'         => [['parts' => [['text' => $text]]]],
                    'generationConfig' => [
                        'responseModalities' => ['AUDIO'],
                        'speechConfig'       => ['voiceConfig' => ['prebuiltVoiceConfig' => ['voiceName' => $voice]]],
                    ],
                ]);
        } catch (\Throwable $e) {
            Log::warning('Chatbot voice (gemini) exception: ' . $e->getMessage());

            return null;
        }

        if ($response->failed()) {
            Log::warning('Chatbot voice (gemini) failed', ['status' => $response->status(), 'body' => mb_substr($response->body(), 0, 1500, 'UTF-8')]);

            return null;
        }

        $inline = $response->json('candidates.0.content.parts.0.inlineData');
        $audio = base64_decode((string) ($inline['data'] ?? ''), true);
        if (! $audio) {
            Log::warning('Chatbot voice (gemini): no audio in response');

            return null;
        }

        // غالباً بيرجع WAV جاهز؛ وإذا رجع PCM خام منضيفله رأس WAV
        return str_starts_with($audio, 'RIFF') ? $audio : $this->wav($audio, (string) ($inline['mimeType'] ?? ''));
    }

    private function wav(string $pcm, string $mime): string
    {
        $rate = preg_match('/rate=(\d+)/', $mime, $m) ? (int) $m[1] : 24000;

        return 'RIFF' . pack('V', 36 + strlen($pcm)) . 'WAVE'
            . 'fmt ' . pack('VvvVVvv', 16, 1, 1, $rate, $rate * 2, 2, 16)
            . 'data' . pack('V', strlen($pcm)) . $pcm;
    }
}
