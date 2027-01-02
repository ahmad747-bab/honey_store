<?php

namespace App\Services\MobileApp;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** خطأ بالشكل الذي يفهمه تطبيق HoneyFlow: { code, message, field }. التطبيق يترجم حسب code */
class AppError extends RuntimeException
{
    public function __construct(public readonly string $errorCode, private readonly int $status = 409, string $message = '')
    {
        parent::__construct($message !== '' ? $message : $errorCode);
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => $this->errorCode, 'message' => $this->getMessage(), 'field' => null], $this->status);
    }

    public function report(): bool
    {
        return true; // أخطاء متوقعة: لا تُكتب في السجل
    }
}
