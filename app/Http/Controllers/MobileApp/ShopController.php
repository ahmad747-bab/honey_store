<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppCart;
use App\Services\MobileApp\AppId;
use App\Services\MobileApp\AppOrders;
use App\Services\Store\ShamCash;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

/** السلة والطلبات والتتبع لتطبيق HoneyFlow */
class ShopController extends Controller
{
    public function __construct(private readonly AppCart $cart, private readonly AppOrders $orders)
    {
    }

    public function cart(Request $request): JsonResponse
    {
        return response()->json($this->cart->result($request->user(), $this->cart->lines($request->user())));
    }

    public function addItem(Request $request): JsonResponse
    {
        $data = $this->line($request);

        return response()->json($this->cart->put($request->user(), AppId::decode($data['productId']), $data['quantity'], true), 201);
    }

    public function updateItem(Request $request): JsonResponse
    {
        $data = $this->line($request);
        $result = $this->cart->put($request->user(), AppId::decode($data['productId']), $data['quantity'], false, $request->boolean('acceptPriceChange'));

        return response()->json(collect($result)->only(['item', 'itemCount']));
    }

    public function removeItem(Request $request): Response
    {
        $this->cart->remove($request->user(), AppId::decode($request->query('productId')));

        return response()->noContent();
    }

    /** سلة الزائر محفوظة بالجهاز، والسيرفر يسعّرها فقط */
    public function preview(Request $request): JsonResponse
    {
        return response()->json($this->cart->result(auth('sanctum')->user(), $this->guestLines($request)));
    }

    /** بعد الدخول: نقل سلة الزائر للحساب مرة واحدة (mergeId) */
    public function merge(Request $request): JsonResponse
    {
        $user = $request->user();
        $lines = $this->cart->lines($user);

        if (Cache::add("mobile-app-merge:{$user->id}:" . sha1($request->text('mergeId')), true, now()->addDay())) {
            foreach ($this->guestLines($request) as $id => $line) {
                $lines[$id] = ['qty' => ($lines[$id]['qty'] ?? 0) + $line['qty'], 'snapshot' => $line['snapshot']];
            }
            $this->cart->save($user, $lines);
        }

        return response()->json($this->cart->result($user, $lines));
    }

    public function checkout(Request $request): JsonResponse
    {
        return response()->json($this->orders->checkout($request->user(), AppId::decode($request->text('addressId'))));
    }

    public function placeOrder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'addressId'         => ['required', 'string'],
            'paymentMethodCode' => ['required', Rule::in(array_keys(config('store.payment_methods')))],
            'idempotencyKey'    => ['required', 'string', 'max:200'],
            'expectedTotalSyp'  => ['nullable', 'numeric', 'min:0'],   // المجموع الذي رآه الزبون
        ]);

        return response()->json($this->orders->place(
            $request->user(), AppId::decode($data['addressId']), $data['paymentMethodCode'], $data['idempotencyKey'], $request->boolean('acceptPriceChanges'),
            isset($data['expectedTotalSyp']) ? (float) $data['expectedTotalSyp'] : null,
        ), 201);
    }

    public function orders(Request $request): JsonResponse
    {
        return response()->json($this->orders->list(
            $request->user(), max(1, (int) $request->query('page', '1')), $request->text('status') ?: null, $request->text('search'), $request->text('stage') ?: null,
        ));
    }

    public function order(Request $request, string $orderId): JsonResponse
    {
        return response()->json($this->orders->details($request->user(), AppId::decode($orderId)));
    }

    public function cancelOrder(Request $request, string $orderId): JsonResponse
    {
        return response()->json($this->orders->cancel($request->user(), AppId::decode($orderId)));
    }

    public function sendTransfer(Request $request, string $orderId): JsonResponse
    {
        $data = $request->validate(['reference' => ['nullable', 'string', 'max:100'], 'document' => ShamCash::RECEIPT_RULES]);

        return response()->json($this->orders->sendTransfer($request->user(), AppId::decode($orderId), $data['reference'] ?? null, $request->file('document')));
    }

    public function tracking(Request $request, string $orderId): JsonResponse
    {
        return response()->json($this->orders->tracking($request->user(), AppId::decode($orderId)));
    }

    private function line(Request $request): array
    {
        return $request->validate(['productId' => ['required', 'string'], 'quantity' => ['required', 'integer', 'min:1', 'max:1000']]);
    }

    private function guestLines(Request $request): array
    {
        $data = $request->validate([
            'items'                    => ['present', 'array', 'max:50'],
            'items.*.productId'        => ['required', 'string'],
            'items.*.quantity'         => ['required', 'integer', 'min:1', 'max:1000'],
            'items.*.priceSnapshotSyp' => ['nullable', 'numeric'],
        ]);

        return collect($data['items'])->mapWithKeys(fn ($i) => [AppId::decode($i['productId']) => [
            'qty'      => (int) $i['quantity'],
            'snapshot' => isset($i['priceSnapshotSyp']) ? (float) $i['priceSnapshotSyp'] : null,
        ]])->all();
    }
}
