<?php

namespace Tests\Feature;

use App\Services\Chat\ReplyVoice;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * 🔊 صوت المساعد: أولاً أماني (أصوات مايكروسوفت عبر edge-tts)، واحتياطاً Gemini.
 * الجملة بتنحفظ بعد أول مرة، والنص بيروح لحاله بدون تعليمات.
 */
class ChatVoiceTest extends TestCase
{
    /** @var list<array> أوامر edge-tts اللي انطلبت */
    private array $edgeCalls = [];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config([
            'services.tts.provider'      => 'edge',
            'services.tts.python'        => 'python',
            'services.tts.edge_voice'    => 'ar-SY-AmanyNeural',
            'services.tts.edge_voice_en' => 'en-US-AvaNeural',
            'services.tts.url'           => 'https://tts.test/v1beta/models',
            'services.tts.key'           => 'test-key',
            'services.tts.model'         => 'voice-model',
            'services.tts.voice'         => 'Kore',
        ]);
    }

    /** edge-tts وهمي: بيكتب mp3 بالمسار المطلوب (أو بيفشل) ويسجّل الأمر والنص */
    private function fakeEdge(bool $works = true): void
    {
        $test = $this;
        $this->app->instance(ReplyVoice::class, new class($test, $works) extends ReplyVoice {
            public function __construct(private ChatVoiceTest $test, private bool $works)
            {
            }

            protected function run(array $command): array
            {
                return $this->test->edgeRan($command, $this->works);
            }
        });
    }

    /** @internal يستدعيه الـ edge-tts الوهمي */
    public function edgeRan(array $cmd, bool $works): array
    {
        $text = file_get_contents($cmd[array_search('--file', $cmd, true) + 1]);
        $this->edgeCalls[] = ['voice' => $cmd[array_search('--voice', $cmd, true) + 1], 'text' => $text, 'cmd' => $cmd];
        if (! $works) {
            return [1, 'connection failed'];
        }
        file_put_contents($cmd[array_search('--write-media', $cmd, true) + 1], 'ID3-MP3-' . $text);

        return [0, ''];
    }

    private function fakeGemini(string $bytes, string $mime = 'audio/wav', int $status = 200): void
    {
        Http::fake(['tts.test/*' => $status === 200
            ? Http::response(['candidates' => [['content' => ['parts' => [['inlineData' => ['mimeType' => $mime, 'data' => base64_encode($bytes)]]]]]]])
            : Http::response(['error' => ['message' => 'quota']], $status)]);
    }

    public function test_amany_reads_arabic_and_the_sentence_is_cached(): void
    {
        $this->fakeEdge();
        Http::fake();

        $res = $this->postJson('/chatbot/voice', ['text' => 'أهلين حمزة، نوّرت!'])->assertOk()->assertHeader('Content-Type', 'audio/mpeg');
        $this->assertSame('ID3-MP3-أهلين حمزة، نوّرت!', $res->getContent());
        $this->assertSame('ar-SY-AmanyNeural', $this->edgeCalls[0]['voice']);
        $this->assertSame('أهلين حمزة، نوّرت!', $this->edgeCalls[0]['text']);       // النص بملف، مو بسطر الأوامر
        $this->assertNotContains('أهلين حمزة، نوّرت!', $this->edgeCalls[0]['cmd']);

        // نفس الجملة: من الملف المحفوظ بدون تشغيل الأداة مرة تانية
        $this->postJson('/chatbot/voice', ['text' => 'أهلين حمزة، نوّرت!'])->assertOk();
        $this->assertCount(1, $this->edgeCalls);
        Http::assertNothingSent();
    }

    public function test_english_text_uses_an_english_voice(): void
    {
        $this->fakeEdge();

        $this->postJson('/chatbot/voice', ['text' => 'Welcome back, Hamza!'])->assertOk();
        $this->assertSame('en-US-AvaNeural', $this->edgeCalls[0]['voice']);
    }

    public function test_falls_back_to_gemini_when_microsoft_voice_fails(): void
    {
        $this->fakeEdge(works: false);
        $wav = 'RIFF' . str_repeat("\0", 40) . 'AUDIO';
        $this->fakeGemini($wav);

        $res = $this->postJson('/chatbot/voice', ['text' => 'عسل السدر'])->assertOk()->assertHeader('Content-Type', 'audio/wav');
        $this->assertSame($wav, $res->getContent());
        Http::assertSent(fn (HttpRequest $r) => $r->url() === 'https://tts.test/v1beta/models/voice-model:generateContent'
            && $r->header('x-goog-api-key')[0] === 'test-key'
            && $r['contents'][0]['parts'][0]['text'] === 'عسل السدر');                    // النص لحاله، بلا تعليمات بتنقرأ
    }

    public function test_gemini_raw_pcm_gets_a_wav_header(): void
    {
        config(['services.tts.provider' => 'gemini']);
        $this->fakeEdge(works: false);
        $this->fakeGemini(str_repeat("\x01\x00", 2400), 'audio/L16;codec=pcm;rate=24000');

        $body = $this->postJson('/chatbot/voice', ['text' => 'عسل السدر'])->assertOk()->getContent();

        $this->assertStringStartsWith('RIFF', $body);
        $this->assertSame(24000, unpack('V', substr($body, 24, 4))[1]);
        $this->assertSame(44 + 4800, strlen($body));
    }

    public function test_when_every_voice_service_fails_the_browser_gets_503(): void
    {
        $this->fakeEdge(works: false);
        $this->fakeGemini('', status: 429);
        $this->postJson('/chatbot/voice', ['text' => 'مرحبا'])->assertStatus(503);
    }

    public function test_prefetch_warms_the_cache_with_amany_only_never_gemini(): void
    {
        $this->fakeEdge();
        Http::fake();

        $this->postJson('/chatbot/voice', ['text' => 'تجهيز مسبق', 'prefetch' => true])->assertNoContent(204);
        $this->postJson('/chatbot/voice', ['text' => 'تجهيز مسبق'])->assertOk()->assertHeader('Content-Type', 'audio/mpeg');
        $this->assertCount(1, $this->edgeCalls);   // الكبسة أخدته من المحفوظ

        // أماني ما ردّت: التجهيز المسبق ما بيلمس حصة Gemini
        $this->edgeCalls = [];
        $this->fakeEdge(works: false);
        $this->postJson('/chatbot/voice', ['text' => 'جملة تانية', 'prefetch' => true])->assertStatus(503);
        Http::assertNothingSent();
    }

    public function test_text_is_required_and_short(): void
    {
        $this->fakeEdge();
        $this->postJson('/chatbot/voice', ['text' => ''])->assertStatus(422);
        $this->postJson('/chatbot/voice', ['text' => str_repeat('ع', 601)])->assertStatus(422);
        $this->assertCount(0, $this->edgeCalls);
    }
}
