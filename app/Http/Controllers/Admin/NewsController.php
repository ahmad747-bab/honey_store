<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminNews;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** تنبيهات الجرس: الأدمن شافها. القائمة نفسها تصل مع كل صفحة */
class NewsController extends Controller
{
    public function __invoke(Request $request, AdminNews $news): Response
    {
        $data = $request->validate(['keys' => ['required', 'array', 'max:60'], 'keys.*' => ['string', 'max:60', 'regex:/^[a-z]+-\d+(-[er]\d+)?$/']]);
        $news->markRead($request->user(), $data['keys']);

        return response()->noContent();
    }
}
