<?php

namespace App\Http\Middleware;

use App\Services\Admin\AdminBoard;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\View;
use Symfony\Component\HttpFoundation\Response;

/** لوحة الإدارة (وقسمها في التطبيق): لحساب الأدمن فقط، وبالعربية دائماً */
class EnsureAdmin
{
    public function __construct(private readonly AdminBoard $board)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user?->isAdmin() && $user->is_active, 403);

        App::setLocale('ar');

        // تُؤخذ قبل قراءة بيانات الصفحة: أي تغيير يقع أثناء تجهيزها يلتقطه التحديث الحي ولا يضيع
        if ($request->isMethod('GET') && ! $request->routeIs('admin.live') && ! $request->is('app/api/*')) {
            View::share(['liveStamp' => $this->board->stamp(), 'newestOrder' => $this->board->newestOrder()]);
        }

        return $next($request);
    }
}
