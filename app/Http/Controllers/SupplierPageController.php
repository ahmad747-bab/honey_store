<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ReadsSupplyForms;
use App\Services\Admin\AdminSuppliers;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\App;

/**
 * صفحة المورد: يفتحها من الرابط الذي يصله بواتساب، بلا حساب. الرمز في الرابط هو ما يعرّف المورد.
 * يجاوب على طلبات التوريد ويعدّل قائمة أسعاره. المنطق في AdminSuppliers.
 */
class SupplierPageController extends Controller
{
    use ReadsSupplyForms;

    public function __construct(private readonly AdminSuppliers $suppliers)
    {
    }

    public function show(string $token): View
    {
        App::setLocale('ar');
        $page = $this->suppliers->portal($token) ?? abort(404);

        return view('supplier.page', $page + ['token' => $token, 'sizes' => $this->suppliers->sizesFor($this->id($token))]);
    }

    /** بصمة الصفحة: تتغيّر عند طلب جديد أو موافقة المتجر، فتحدّث الصفحة نفسها */
    public function stamp(string $token): Response
    {
        return response($this->suppliers->portal($token)['stamp'] ?? abort(404))->header('Cache-Control', 'no-store');
    }

    public function answer(Request $request, string $token, int $supply): RedirectResponse
    {
        return $this->done($token, $this->suppliers->answer($supply, $this->readAnswers($request), $this->id($token)));
    }

    public function price(Request $request, string $token): RedirectResponse
    {
        return $this->done($token, $this->suppliers->savePrice($this->id($token), ...array_values($this->readPrice($request))));
    }

    public function prices(Request $request, string $token): RedirectResponse
    {
        return $this->done($token, $this->suppliers->savePrices($this->id($token), $this->readPrices($request)));
    }

    private function id(string $token): int
    {
        return $this->suppliers->supplierByToken($token) ?? abort(404);
    }

    private function done(string $token, string $message): RedirectResponse
    {
        return redirect()->route('supplier.page', $token)->with('done', $message);
    }
}
