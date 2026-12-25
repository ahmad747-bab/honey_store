<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminOffers;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/** العروض. المنطق في AdminOffers */
class OffersController extends Controller
{
    public function __construct(private readonly AdminOffers $offers)
    {
    }

    public function index(Request $request): View
    {
        $filter = (string) $request->query('status', 'running');
        $filter = isset(AdminOffers::STATES[$filter]) ? $filter : 'running';
        $current = $request->integer('offer') ?: null;

        return view('admin.offers.index', [
            'counts' => $this->offers->counts(), 'filter' => $filter, 'offers' => $this->offers->page($filter),
            'current' => $current ? $this->offers->find($current) : null, 'missing' => $current,
            'query' => array_filter(['status' => $filter === 'running' ? null : $filter, 'page' => $request->integer('page') > 1 ? $request->integer('page') : null]),
        ]);
    }

    public function create(Request $request): View
    {
        return view('admin.offers.create', $this->offers->form($request->integer('like') ?: null, $request->integer('product') ?: null));
    }

    /** الحاسبة: جزء صفحة يتجدد مع كل تعديل في النموذج */
    public function preview(Request $request): View
    {
        try {
            return view('admin.offers.preview', ['plan' => $this->offers->preview($this->input($request)), 'message' => null]);
        } catch (ValidationException $e) {
            return view('admin.offers.preview', ['plan' => null, 'message' => $e->validator->errors()->first()]);
        }
    }

    public function store(Request $request): RedirectResponse
    {
        [$id, $done] = $this->offers->publish($this->input($request), $request->boolean('accept_loss'));

        return redirect()->route('admin.offers', ['offer' => $id])->with('done', $done);
    }

    public function stop(Request $request, int $offer): RedirectResponse
    {
        return back()->with('done', $this->offers->stop($offer, $request->boolean('season')));
    }

    public function restart(int $offer): RedirectResponse
    {
        return back()->with('done', $this->offers->restart($offer));
    }

    public function moveEnd(Request $request, int $offer): RedirectResponse
    {
        $data = $request->validate(['until' => ['required', 'date_format:Y-m-d']], ['until.*' => 'اختار تاريخ النهاية.']);

        return back()->with('done', $this->offers->moveEnd($offer, $data['until']));
    }

    private function input(Request $request): array
    {
        return Validator::make($request->all(), [
            'kind' => ['required', 'in:' . implode(',', array_keys(AdminOffers::KINDS))],
            'product' => ['nullable', 'integer'], 'products' => ['nullable', 'array', 'max:100'], 'products.*' => ['integer'], 'size' => ['nullable', 'integer'],
            'type' => ['nullable', 'in:percent,price'], 'value' => ['nullable', 'numeric', 'max:100000000'],
            'title' => ['nullable', 'string', 'max:120'], 'title_en' => ['nullable', 'string', 'max:120'],
            'from' => ['nullable', 'date_format:Y-m-d'], 'length' => ['nullable', 'in:3,7,14,30,date'], 'until' => ['nullable', 'date_format:Y-m-d'], 'hours' => ['nullable', 'integer', 'between:1,5'],
        ], ['kind.*' => 'اختار نوع العرض.', 'value.*' => 'الحسم لازم يكون رقم.', 'title.*' => 'اسم الموسم أطول من اللازم.', 'from.*' => 'اختار تاريخ البداية.', 'until.*' => 'اختار تاريخ النهاية.', 'hours.*' => 'العرض الملكي من ساعة لـ 5 ساعات.'])->validate();
    }
}
