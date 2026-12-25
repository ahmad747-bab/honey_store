<?php

namespace App\Services\Notify;

use App\Models\AppDevice;
use App\Models\PageDevice;
use App\Services\MobileApp\WebPush;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** إرسال الإشعار لمتصفح الجوال وهو مغلق (التطبيق وصفحات الموقع)، عبر خدمة الشركة نفسها: Google أو Apple أو Mozilla */
class BrowserPush
{
    private const SERVICES = '~^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/~';

    /** النت ممكن ينقطع لحظة: نعيد المحاولة بعد هذه الفواصل (ميلي ثانية) */
    private const AGAIN = [1000, 4000, 10000];

    /** المفتاح العام الذي يحتاجه المتصفح ليشترك، أو null إذا لم تُنشأ المفاتيح بعد (php artisan store:push keys) */
    public static function key(): ?string
    {
        return config('services.web_push.private') ? config('services.web_push.public') : null;
    }

    /** اشتراك متصفح كما يرسله الجوال */
    public static function rules(): array
    {
        return [
            'address'     => ['required', 'string', 'max:2000', 'regex:' . self::SERVICES],
            'keys'        => ['required', 'array'],
            'keys.p256dh' => ['required', 'string', 'size:87'],
            'keys.auth'   => ['required', 'string', 'size:22'],
        ];
    }

    /**
     * @param Collection<int, AppDevice|PageDevice> $devices
     * @param callable(AppDevice|PageDevice): array $message ما يقرؤه ملف sw.js
     * @return int عدد الأجهزة التي قبلت خدمتها الإشعار
     */
    public function send(Collection $devices, callable $message): int
    {
        $push = config('services.web_push');
        if (! self::key()) {
            return 0;
        }

        $accepted = 0;
        foreach ($devices->values()->chunk(50) as $chunk) {
            $answers = Http::pool(function (Pool $pool) use ($chunk, $message, $push) {
                foreach ($chunk as $i => $device) {
                    $pool->as("d{$i}")->timeout(20)->connectTimeout(10)->retry(self::AGAIN, when: fn (?\Throwable $error) => $this->worthRetrying($error, $device), throw: false)
                        ->withHeaders(WebPush::headers($device->address, $push['public'], $push['private'], $push['subject']))
                        ->withBody(WebPush::encrypt(json_encode($message($device), JSON_UNESCAPED_UNICODE), $device->keys['p256dh'], $device->keys['auth']), 'application/octet-stream')
                        ->post($device->address);
                }
            });
            foreach ($chunk as $i => $device) {
                $accepted += $this->settle($device, $answers["d{$i}"] ?? null);
            }
        }

        return $accepted;
    }

    private function worthRetrying(?\Throwable $error, AppDevice|PageDevice $device): bool
    {
        return $error instanceof ConnectionException
            || ($error instanceof RequestException && ($error->response->serverError() || ($this->unknown($error->response) && $this->isNew($device))));
    }

    /** الخدمة لا تعرف هذا الجوال: أوقف الإشعارات، أو حذف المتصفح، أو اشترك قبل لحظة ولسا ما انتشر خبره عندها */
    private function unknown(Response $answer): bool
    {
        return in_array($answer->status(), [404, 410], true);
    }

    private function isNew(AppDevice|PageDevice $device): bool
    {
        return $device->updated_at->gt(now()->subMinutes(10));
    }

    private function settle(AppDevice|PageDevice $device, mixed $answer): int
    {
        if ($answer instanceof Response && $answer->successful()) {
            return 1;
        }
        if ($answer instanceof Response && $this->unknown($answer) && ! $this->isNew($device)) {
            $device->delete();
        } else {
            Log::warning('Push failed', ['device' => $device->getTable() . ' ' . $device->id, 'status' => $answer instanceof Response ? $answer->status() : 'no connection']);
        }

        return 0;
    }
}
