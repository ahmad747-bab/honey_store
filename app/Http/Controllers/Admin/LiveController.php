<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBoard;
use Illuminate\Http\JsonResponse;

/** تسأله اللوحة كل بضع ثوانٍ: هل تغيّر شيء؟ عندها تجلب صفحتها من جديد، ومعها التنبيهات (AdminNews) */
class LiveController extends Controller
{
    public function __invoke(AdminBoard $board): JsonResponse
    {
        return response()->json(['stamp' => $board->stamp()])->header('Cache-Control', 'no-store');
    }
}
