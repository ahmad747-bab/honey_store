<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Store\Contracts\OrderService;
use App\Services\Store\DeliveryFees;
use App\Services\Store\PriceChanged;
use App\Services\Store\ShamCash;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

/** الطلبات بشكل تطبيق HoneyFlow. الإنشاء والأسعار والمخزون من OrderService نفسه، فيظهر الطلب في "طلباتي" بالموقع */
class AppOrders
{
    public const DELIVERY = ['code' => 'store_delivery', 'nameAr' => 'توصيل إلى العنوان', 'nameEn' => 'Delivery to your address'];

    public function __construct(
        private readonly OrderService $orders,
        private readonly AppCart $cart,
        private readonly AppAccount $account,
        private readonly AppCourier $courier,
        private readonly ShamCash $shamCash,
        private readonly DeliveryFees $fees,
    ) {
    }

    /** @param int $addressId العنوان المختار بالشاشة (0: الافتراضي)، ومنه رسوم التوصيل */
    public function checkout(User $user, int $addressId = 0): array
    {
        $cart = $this->cart->result($user, $this->cart->lines($user));
        $addresses = $this->account->addresses($user);
        $city = $this->account->cityOf($user, $addressId);
        $fee = $this->fees->of($city);
        $words = DeliveryFees::words($fee, config("store.cities.{$city}") ?? ['ar' => '', 'en' => '']);
        $blockers = array_values(array_unique(array_merge(
            $cart['items'] === [] ? ['EMPTY_CART'] : [],
            $addresses === [] ? ['NO_ADDRESS'] : [],
            ...array_column($cart['items'], 'issueCodes'),
        )));

        return [
            'cart'                    => $cart,
            'addresses'               => $addresses,
            'deliveryMethods'         => [self::DELIVERY + [
                'descriptionAr'     => $words['ar'],
                'descriptionEn'     => $words['en'],
                'feeSyp'            => $fee === null ? null : AppId::money($fee), // null: المتجر يحددها لاحقاً، وليست مجانية
                'estimatedTotalSyp' => AppId::money((float) $cart['totalSyp'] + (float) $fee),
                'currencyCode'      => 'SYP',
                'kind'              => 'standard_city',
                'isAvailable'       => $addresses !== [],
                'unavailableReason' => $addresses === [] ? 'ADDRESS_REQUIRED' : null,
                'originCityCode'    => null,
                'estimatedMinDays'  => null,
                'estimatedMaxDays'  => null,
                'pickupLocations'   => [],
            ]],
            // cash_on_delivery و sham_cash: نفس الأسماء معرّفة في التطبيق
            'paymentMethods'          => collect(config('store.payment_methods'))->map(fn ($name, $code) => [
                'code'          => $code,
                'nameAr'        => $name['ar'],
                'nameEn'        => $name['en'],
                'descriptionAr' => null,
                'descriptionEn' => null,
            ])->values()->all(),
            'deliveryDistanceKm'      => null,
            'deliveryDistanceMethod'  => null,
            'deliveryPricingRevision' => null,
            'blockers'                => $blockers,
            'checkoutAvailable'       => $blockers === [],
        ];
    }

    /** idempotencyKey: لو أعاد التطبيق نفس الطلب (نت ضعيف) يرجع الطلب الأول ولا يتكرر */
    public function place(User $user, int $addressId, string $paymentMethod, string $idempotencyKey, bool $acceptPriceChanges, ?float $expectedTotal = null): array
    {
        $key = "mobile-app-order:{$user->id}:" . sha1($idempotencyKey);

        return Cache::lock("{$key}:lock", 30)->block(20, function () use ($user, $addressId, $paymentMethod, $key, $acceptPriceChanges, $expectedTotal) {
            if ($existing = Cache::get($key)) {
                return $this->details($user, $existing);
            }

            $lines = $this->cart->lines($user);
            $cart = $this->cart->result($user, $lines);
            if ($cart['items'] === []) {
                throw new AppError('EMPTY_CART');
            }
            if (! collect($this->account->addresses($user))->contains('id', AppId::encode($addressId))) {
                throw new AppError('ADDRESS_NOT_FOUND', 404);
            }
            if (! $acceptPriceChanges && collect($cart['items'])->contains('priceChanged', true)) {
                throw new AppError('PRICE_CHANGED');
            }

            try {
                $order = $this->orders->place($user, [
                    'address_id'     => $addressId,
                    'payment_method' => $paymentMethod,
                    'expected_total' => $expectedTotal,
                    'hive_reward_id' => AppId::decode($cart['hiveReward']['id'] ?? null) ?: null,
                    'items'          => array_map(fn ($item) => [
                        'product_variant_id' => AppId::decode($item['productId']),
                        'quantity'           => $item['quantity'],
                    ], $cart['items']),
                ]);
            } catch (PriceChanged) {
                throw new AppError('PRICE_CHANGED');
            } catch (ValidationException $e) {
                throw new AppError(isset($e->errors()['limit']) ? 'ORDER_LIMIT' : 'INSUFFICIENT_STOCK', 409, collect($e->errors())->flatten()->implode(' '));
            }

            Cache::put($key, $order['id'], now()->addDay());
            $this->cart->clear($user);

            return $this->details($user, $order['id']);
        });
    }

    /** قائمة "طلباتي": 10 بكل صفحة، مع بحث برقم الطلب أو اسم المنتج */
    public function list(User $user, int $page, ?string $status, string $search, ?string $stage = null): array
    {
        $search = mb_strtolower(trim($search, " \t\n#"));
        $orders = collect($this->orders->recent($user, 200))
            ->when($status, fn ($c) => $c->filter(fn ($o) => $this->status($o['status']) === $status))
            ->when($stage, fn ($c) => $c->where('status', $stage))
            ->when($search !== '', fn ($c) => $c->filter(fn ($o) => str_contains((string) $o['id'], $search)
                || collect($o['items'])->contains(fn ($i) => str_contains(mb_strtolower($i['nameAr'] . ' ' . $i['nameEn']), $search))));

        return [
            'orders'  => $orders->forPage($page, 10)->values()->map(fn ($o) => [
                'id'            => AppId::encode($o['id']),
                'reference'     => '#' . $o['id'],
                'totalSyp'      => AppId::money($o['totalPrice']),
                'currencyCode'  => 'SYP',
                'createdAt'     => $o['createdAt']->toIso8601ZuluString(),
                'status'        => $this->status($o['status']),
                'stage'         => $o['status'],
                'paymentStatus' => $this->paymentStatus($o['paymentStatus']),
                'itemCount'     => $o['totalItems'],
                'previewItems'  => array_map(fn ($i) => [
                    'nameAr' => $this->itemName($i, 'Ar'), 'nameEn' => $this->itemName($i, 'En'), 'imageRef' => $i['image'], 'quantity' => $i['quantity'],
                ], array_slice($o['items'], 0, 3)),
            ])->all(),
            'page'    => $page,
            'hasMore' => $orders->count() > $page * 10,
        ];
    }

    public function details(User $user, int $orderId): array
    {
        $o = $this->find($user, $orderId);

        return [
            'id'                      => AppId::encode($o['id']),
            'reference'               => '#' . $o['id'],
            'status'                  => $this->status($o['status']),
            'stage'                   => $o['status'],
            'stageTimes'              => (object) array_map(fn ($at) => $at->toIso8601ZuluString(), array_filter($o['events']) + ['pending' => $o['createdAt']]),
            'paymentStatus'           => $this->paymentStatus($o['paymentStatus']),
            'paymentConfirmedAt'      => $o['paymentStatus'] === 'paid' ? ($o['paidAt'] ?? $o['events']['delivered'] ?? null)?->toIso8601ZuluString() : null,
            'paymentMethodCode'       => $o['paymentMethod'],
            'paymentMethodNameAr'     => config("store.payment_methods.{$o['paymentMethod']}.ar", $o['paymentMethod']),
            'paymentMethodNameEn'     => config("store.payment_methods.{$o['paymentMethod']}.en", $o['paymentMethod']),
            'shamCash'                => $o['transfer'] === null ? null : [
                'state'     => $o['transfer']['state'],
                'account'   => $this->shamCash->account(),
                'reference' => $o['transfer']['number'],
                'sentAt'    => $o['transfer']['at']?->toIso8601ZuluString(),
            ],
            // جملة جاهزة عن مصاري الطلب: آخر موعد للتحويل، أو مبلغ طلب ملغى لازم يرجع (owed, check, returned, nothing)
            'paymentNoteAr'           => $o['paymentNote']['ar'] ?? null,
            'paymentNoteEn'           => $o['paymentNote']['en'] ?? null,
            'payBefore'               => $o['payBefore']?->toIso8601ZuluString(),
            'refundState'             => $o['refund'],
            'deliveryMethodCode'      => self::DELIVERY['code'],
            'deliveryMethodNameAr'    => self::DELIVERY['nameAr'],
            'deliveryMethodNameEn'    => self::DELIVERY['nameEn'],
            'deliveryMethodKind'      => 'standard_city',
            'deliveryOriginCityCode'  => null,
            'deliveryEstimatedMinDays' => null,
            'deliveryEstimatedMaxDays' => null,
            'pickupLocation'          => null,
            'address'                 => collect($this->account->addressView($user, $o['address']))->except(['latitude', 'longitude', 'isDefault'])->all(),
            'itemCount'               => $o['totalItems'],
            'subtotalSyp'             => AppId::money($o['totalPrice'] + $o['discount'] - (float) $o['deliveryFee']),
            'deliveryFeeSyp'          => AppId::money((float) $o['deliveryFee']),
            'deliveryFeeKnown'        => $o['deliveryFee'] !== null,   // false: المتجر يخبر الزبون بها، مو مجاني
            'deliveryDistanceKm'      => null,
            'deliveryDistanceMethod'  => null,
            'deliveryPricingMode'     => null,
            'deliveryPricingRevision' => null,
            'discountSyp'             => AppId::money($o['discount']),
            'totalSyp'                => AppId::money($o['totalPrice']),
            'currencyCode'            => 'SYP',
            'items'                   => array_map(fn ($i) => [
                'productId'    => AppId::encode($i['variantId']),
                'slug'         => 'item--' . $i['variantId'],
                'nameAr'       => $this->itemName($i, 'Ar'),
                'nameEn'       => $this->itemName($i, 'En'),
                'imageRef'     => $i['image'],
                'unitPriceSyp' => AppId::money($i['unitPrice']),
                'quantity'     => $i['quantity'],
                'lineTotalSyp' => AppId::money($i['subtotal']),
            ], $o['items']),
            'createdAt'               => $o['createdAt']->toIso8601ZuluString(),
        ];
    }

    /** الزبون حوّل شام كاش وبعت رقم العملية أو صورتها */
    public function sendTransfer(User $user, int $orderId, ?string $number, ?UploadedFile $receipt): array
    {
        $this->find($user, $orderId);
        if (! $this->shamCash->send($user, $orderId, $number, $receipt)) {
            throw new AppError('PAYMENT_NOT_DUE', 409, __('هالطلب ما بقى عليه دفعة.'));
        }

        return $this->details($user, $orderId);
    }

    public function cancel(User $user, int $orderId): array
    {
        return match ($this->orders->cancel($user, $orderId)) {
            OrderService::CANCELLED => $this->details($user, $orderId),
            OrderService::NOT_FOUND => throw new AppError('ORDER_NOT_FOUND', 404),
            default                 => throw new AppError('ORDER_NOT_CANCELLABLE'),
        };
    }

    /** مراحل التطبيق تأتي من "assignment"، فنملؤها من حالة الطلب عندنا */
    public function tracking(User $user, int $orderId): array
    {
        $o = $this->find($user, $orderId);
        $stage = ['preparing' => 'preparing', 'out_for_delivery' => 'out_for_delivery', 'delivered' => 'delivered', 'cancelled' => 'cancelled'][$o['status']] ?? null;
        $address = $o['address'];
        $courier = in_array($o['status'], ['delivered', 'cancelled'], true) ? null : $this->courier->forOrder($orderId);

        return [
            'orderId'                  => AppId::encode($o['id']),
            'orderReference'           => '#' . $o['id'],
            'orderStatus'              => $this->status($o['status']),
            'paymentStatus'            => $this->paymentStatus($o['paymentStatus']),
            'deliveryMethodNameAr'     => self::DELIVERY['nameAr'],
            'deliveryMethodNameEn'     => self::DELIVERY['nameEn'],
            'deliveryEstimatedMinDays' => null,
            'deliveryEstimatedMaxDays' => null,
            'assignment'               => $stage === null ? null : [
                'id'                => AppId::encode($o['id']),
                'status'            => $courier['stage'] ?? $stage,
                'trackingActive'    => $courier['active'] ?? false,
                'trackingStartedAt' => $courier['startedAt'] ?? null,
                'trackingEndedAt'   => $courier['endedAt'] ?? null,
                'agentName'         => $courier['name'] ?? (app()->getLocale() === 'en' ? 'Esraa Royal Honey delivery' : 'توصيل عسل إسراء الملكي'),
                'agentPhone'        => $courier['phone'] ?? null,
                'failed'            => ($failed = $courier['failed'] ?? null) ? collect($failed)->only('customerAr', 'customerEn', 'at')->all() : null,
                'destination'       => $address['lat'] !== null ? ['latitude' => (float) $address['lat'], 'longitude' => (float) $address['lng']] : null,
                'updatedAt'         => ($o['events'][$o['status']] ?? $o['createdAt'])->toIso8601ZuluString(),
            ],
            'latestLocation'           => ($courier['active'] ?? false) ? $courier['location'] : null,
            'realtimeChannel'          => 'order:' . $o['id'],
            'etaAvailable'             => ($courier['minutes'] ?? null) !== null,
            'etaMinutes'               => $courier['minutes'] ?? null,
            'serverTime'               => now()->toIso8601ZuluString(),
            'paymentNoteAr'            => $o['paymentNote']['ar'] ?? null,
            'paymentNoteEn'            => $o['paymentNote']['en'] ?? null,
        ];
    }

    private function find(User $user, int $orderId): array
    {
        return $this->orders->find($user, $orderId) ?? throw new AppError('ORDER_NOT_FOUND', 404);
    }

    private function status(string $status): string
    {
        return ['delivered' => 'fulfilled', 'cancelled' => 'cancelled'][$status] ?? 'pending_confirmation';
    }

    private function paymentStatus(?string $status): string
    {
        return in_array($status, ['paid', 'failed', 'refunded'], true) ? $status : 'unpaid';
    }

    private function itemName(array $item, string $lang): string
    {
        return AppId::digits(trim(($item["name{$lang}"] ?: $item['nameAr']) . ' ' . ($item["size{$lang}"] ?: $item['sizeAr'])));
    }
}
