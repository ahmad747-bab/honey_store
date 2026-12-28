<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminCouriers;
use App\Services\Store\DeliveryFees;
use App\Support\Arabic;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** المندوبون. المنطق في AdminCouriers */
class CouriersController extends Controller
{
    public function __construct(private readonly AdminCouriers $couriers)
    {
    }

    public function index(Request $request): View
    {
        $current = $request->integer('courier') ?: null;

        return view('admin.couriers.index', [
            'list' => $this->couriers->list(), 'waiting' => $this->couriers->waitingCount(), 'available' => $this->couriers->available(),
            'current' => $current ? $this->couriers->find($current) : null, 'missing' => $current,
        ]);
    }

    /** طلبات بلا مندوب، حسب المنطقة */
    public function areas(): View
    {
        return view('admin.couriers.areas', ['list' => $this->couriers->list(), 'waiting' => $this->couriers->waitingCount(), 'areas' => $this->couriers->areas(), 'available' => $this->couriers->available()]);
    }

    /** رسوم التوصيل لكل محافظة */
    public function fees(DeliveryFees $fees): View
    {
        return view('admin.couriers.fees', ['list' => $this->couriers->list(), 'waiting' => $this->couriers->waitingCount(), 'fees' => $fees->all()]);
    }

    public function saveFees(Request $request, DeliveryFees $fees): RedirectResponse
    {
        $given = is_array($request->input('fees')) ? $request->input('fees') : [];
        $request->merge(['fees' => array_map(fn ($fee) => is_scalar($fee) && trim((string) $fee) !== '' ? trim(Arabic::digits((string) $fee)) : (is_array($fee) ? 'x' : null), $given)]);
        $data = $request->validate(['fees' => ['required', 'array'], 'fees.*' => ['nullable', 'integer', 'min:0', 'max:1000000']], ['fees.*' => 'الرسوم لازم تكون رقم بلا فواصل، من 0 لمليون.']);
        $fees->save(collect(config('store.cities'))->map(fn ($city, $code) => isset($data['fees'][$code]) ? (int) $data['fees'][$code] : null)->all());

        return back()->with('done', 'انحفظت الرسوم، وصارت ظاهرة للزبون بالموقع والتطبيق.');
    }

    public function give(Request $request): RedirectResponse
    {
        $data = $request->validate(['orders' => ['required', 'array', 'max:100'], 'orders.*' => ['integer'], 'courier' => ['required', 'integer']], ['orders.*' => 'اختار طلب واحد على الأقل.', 'courier.*' => 'اختار المندوب.']);

        return back()->with('done', $this->couriers->give(array_map('intval', $data['orders']), (int) $data['courier'], $request->user()));
    }

    public function save(Request $request): RedirectResponse
    {
        $data = $request->validate($this->rules() + $this->login(), $this->messages());
        $courier = $this->couriers->create($data);

        return redirect()->route('admin.couriers', ['courier' => $courier->id])->with('done', "انضاف {$courier->full_name} وتولّد رابطه الخاص. ابعتله ياه من هون.");
    }

    public function update(Request $request, int $courier): RedirectResponse
    {
        $data = $request->validate($this->rules() + ['email' => ['nullable', 'email', 'max:150'], 'password' => ['nullable', 'string', 'min:8', 'max:100', 'required_with:email']], $this->messages());

        return back()->with('done', $this->couriers->update($courier, ['active' => $request->boolean('is_active'), 'password' => $data['password'] ?? null, 'email' => $data['email'] ?? null] + $data));
    }

    public function settle(Request $request, int $courier): RedirectResponse
    {
        $data = $request->validate(['seen' => ['required', 'numeric']]);

        return back()->with('done', $this->couriers->settle($courier, (float) $data['seen'], $request->user()));
    }

    private function rules(): array
    {
        return ['name' => ['required', 'string', 'max:100'], 'phone' => ['required', 'regex:/^09\d{8}$/']];
    }

    /** الدخول للتطبيق اختياري: الإيميل وكلمة السر مع بعض، أو ولا واحد */
    private function login(): array
    {
        return ['email' => ['nullable', 'email', 'max:150', 'required_with:password'], 'password' => ['nullable', 'string', 'min:8', 'max:100', 'required_with:email']];
    }

    private function messages(): array
    {
        return ['name.*' => 'اكتب اسم المندوب.', 'phone.*' => 'رقم الهاتف لازم يكون 10 أرقام ويبلش بـ 09.', 'email.*' => 'الإيميل مو صحيح.', 'email.required_with' => 'اكتب إيميله مع كلمة السر.', 'password.*' => 'كلمة السر 8 أحرف أو أكتر.'];
    }
}
