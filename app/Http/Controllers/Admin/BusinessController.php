<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBusiness;
use App\Support\Arabic;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** التجار والصيادلة: الملف الكامل والقرار. المنطق في AdminBusiness */
class BusinessController extends Controller
{
    private const RATE_MESSAGES = [
        'rate.*'              => 'اختار النسبة العادية أو نسبة خاصة.',
        'percent.required_if' => 'اكتب النسبة الخاصة لهالحساب.',
        'percent.*'           => 'النسبة الخاصة رقم صحيح من 0 لـ ' . AdminBusiness::MAX_PERCENT . '.',
    ];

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
        ] + $this->rateRules($request, 'sometimes'), self::RATE_MESSAGES + [
            'checked.accepted_if' => 'علّم إنك راجعت الملف قبل الموافقة.',
            'reason.required_if'  => 'اختار سبب الرفض.',
            'note.required_if'    => 'اكتب رسالتك لصاحب الحساب.',
            'note.max'            => 'الرسالة طويلة، اختصرها لـ 500 حرف.',
        ]);
        $note = trim(implode('. ', array_filter([$data['reason'] ?? null, trim((string) ($data['note'] ?? ''))]))) ?: null;

        return back()->with('done', $this->business->decide($account, $data['decision'], $data['seen'], $note, $request->user(), $this->percent($data)));
    }

    /** تغيير خصم حساب معتمد */
    public function discount(Request $request, int $account): RedirectResponse
    {
        $data = $request->validate(['seen' => ['required', 'string']] + $this->rateRules($request, 'required'), self::RATE_MESSAGES);

        return back()->with('done', $this->business->setDiscount($account, $this->percent($data), $data['seen'], $request->user()));
    }

    /** أثر النسبة التي يكتبها الأدمن الآن، قبل الحفظ */
    public function price(Request $request, int $account): View
    {
        $bad = Validator::make($request->all(), $this->rateRules($request, 'required'), self::RATE_MESSAGES);

        return view('admin.business.effect', $bad->fails()
            ? ['effect' => null, 'message' => $bad->errors()->first()]
            : ['effect' => $this->business->tryPercent($account, $this->percent($bad->validated())) ?? abort(404)]);
    }

    /** rate: standard = النسبة العادية لنوع النشاط، special = نسبة خاصة مكتوبة في percent */
    private function rateRules(Request $request, string $presence): array
    {
        $request->merge(['percent' => $request->input('rate') === 'special' ? Arabic::digits(trim((string) $request->input('percent'))) : null]);

        return [
            'rate'    => [$presence, Rule::in(['standard', 'special'])],
            'percent' => ['nullable', 'required_if:rate,special', 'integer', 'between:0,' . AdminBusiness::MAX_PERCENT],
        ];
    }

    private function percent(array $data): ?int
    {
        return ($data['rate'] ?? null) === 'special' ? (int) $data['percent'] : null;
    }
}
