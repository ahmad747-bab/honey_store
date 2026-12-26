<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Store\ShamCash;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** حساب المتجر على شام كاش: ما يراه الزبون بعد أن يختار هذه الطريقة */
class ShamCashController extends Controller
{
    public function show(ShamCash $shamCash): View
    {
        return view('admin.sham-cash', ['account' => $shamCash->account()]);
    }

    public function save(Request $request, ShamCash $shamCash): RedirectResponse
    {
        $data = $request->validate([
            'name'    => ['required', 'string', 'max:120'],
            'number'  => ['required', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:120'],
            'qr'      => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'name.required'   => 'اكتب اسم الحساب متل ما بيطلع للزبون وقت يحوّل.',
            'number.required' => 'اكتب رقم الحساب.',
            'qr.*'            => 'الباركود لازم يكون صورة JPG أو PNG، وأصغر من 10 ميغا.',
        ]);
        $shamCash->saveAccount($data, $request->file('qr'));

        return back()->with('done', 'انحفظ حساب شام كاش، وصار ظاهر للزبون بالموقع والتطبيق.');
    }
}
