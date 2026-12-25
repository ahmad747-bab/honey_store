<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBusiness;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** التجار والصيادلة: الملف الكامل والقرار. المنطق في AdminBusiness */
class BusinessController extends Controller
{
    public function __construct(private readonly AdminBusiness $business)
    {
    }

    public function index(Request $request): View
    {
        $counts = $this->business->counts();
        $filter = (string) $request->query('status', 'all');
        $filter = isset($counts[$filter]) ? $filter : 'all';
        $search = trim((string) $request->query('q'));
        $current = $request->integer('account') ?: null;

        return view('admin.business.index', [
            'counts'   => $counts,
            'filter'   => $filter,
            'search'   => $search,
            'accounts' => $this->business->page($filter, $search),
            'current'  => $current ? $this->business->find($current) : null,
            'missing'  => $current,
            'query'    => array_filter(['status' => $filter === 'all' ? null : $filter, 'q' => $search, 'page' => $request->integer('page') > 1 ? $request->integer('page') : null]),
        ]);
    }

    public function license(int $account): StreamedResponse
    {
        return $this->business->licenseFile($account) ?? abort(404);
    }

    public function decide(Request $request, int $account): RedirectResponse
    {
        $data = $request->validate([
            'decision' => ['required', Rule::in(['approve', 'reject', 'ask', 'withdraw'])],
            'seen'     => ['required', 'string'],
            'checked'  => ['accepted_if:decision,approve'],
            'reason'   => ['nullable', 'required_if:decision,reject', Rule::in(AdminBusiness::REJECT_REASONS)],
            'note'     => ['nullable', 'string', 'max:500', 'required_if:decision,ask,withdraw'],
        ], [
            'checked.accepted_if' => 'علّم إنك راجعت الملف قبل الموافقة.',
            'reason.required_if'  => 'اختار سبب الرفض.',
            'note.required_if'    => 'اكتب رسالتك لصاحب الحساب.',
            'note.max'            => 'الرسالة طويلة، اختصرها لـ 500 حرف.',
        ]);
        $note = trim(implode('. ', array_filter([$data['reason'] ?? null, trim((string) ($data['note'] ?? ''))]))) ?: null;

        return back()->with('done', $this->business->decide($account, $data['decision'], $data['seen'], $note, $request->user()));
    }
}
