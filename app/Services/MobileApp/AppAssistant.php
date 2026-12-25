<?php

namespace App\Services\MobileApp;

use App\Models\User;
use App\Services\Chat\ChatAssistant;

/**
 * مساعد الموقع نفسه داخل التطبيق: الذكاء كله في ChatAssistant،
 * وهنا نحوّل بطاقات الرد وأزراره إلى ما يستطيع التطبيق عرضه (شاشات التطبيق بدل روابط الموقع).
 */
class AppAssistant
{
    public function __construct(private readonly ChatAssistant $assistant, private readonly AppCart $cart)
    {
    }

    public function reply(?User $user, string $message, array $history, array $guestCart, ?array $pick): array
    {
        $cart = $user
            ? collect($this->cart->lines($user))->map(fn ($line, $id) => ['variantId' => (int) $id, 'qty' => (int) $line['qty']])->values()->all()
            : array_map(fn ($line) => ['variantId' => AppId::decode($line['productId']), 'qty' => (int) $line['quantity']], $guestCart);

        $result = $this->assistant->reply($user, $message, $history, $cart, null, $pick)
            ?? ['reply' => __('المساعد غير متاح حالياً، جرّب بعد قليل.'), 'blocks' => []];

        return [
            'reply'  => AppId::digits((string) $result['reply']),
            'blocks' => array_values(array_filter(array_map(fn ($block) => $this->block($block), $result['blocks'] ?? []))),
        ];
    }

    private function block(array $block): ?array
    {
        return match ($block['type']) {
            'products' => ['type' => 'products', 'items' => array_values(array_filter(array_map(fn ($card) => $this->product($card), $block['items'])))],
            'order'    => [
                'type'      => 'order',
                'orderId'   => AppId::encode((int) $block['id']),
                'reference' => '#' . $block['id'],
                'cancelled' => $block['cancelled'],
                'totalSyp'  => AppId::money((float) $block['totalPrice']),
                'itemsAr'   => AppId::digits((string) $block['itemsAr']),
                ...array_intersect_key($block, array_flip(['statusAr', 'statusEn', 'itemsEn', 'totalItems', 'createdAt'])),
                'steps'     => array_map(fn ($step) => ['labelAr' => $step['ar'], 'labelEn' => $step['en'], 'done' => $step['done'], 'current' => $step['current']], $block['steps']),
            ],
            'cart'     => [
                'type'     => 'cart',
                'lines'    => array_map(fn ($line) => [
                    'productId' => AppId::encode((int) $line['variantId']),
                    'nameAr'    => $line['nameAr'], 'nameEn' => $line['nameEn'], 'sizeAr' => AppId::digits($line['sizeAr']), 'sizeEn' => $line['sizeEn'],
                    'quantity'  => $line['qty'], 'lineTotalSyp' => AppId::money((float) $line['lineTotal']),
                ], $block['lines']),
                'totalSyp' => AppId::money((float) $block['total']),
            ],
            'compare'  => ['type' => 'compare', 'items' => array_map(fn ($item) => [
                'slug' => $item['slug'], 'nameAr' => $item['nameAr'], 'nameEn' => $item['nameEn'], 'image' => $item['image'],
                'rows' => array_map(fn ($row) => ['key' => $row['key'], 'labelAr' => $row['labelAr'], 'labelEn' => $row['labelEn'], 'valueAr' => $row['valueAr'], 'valueEn' => $row['valueEn']], $item['rows']),
            ], $block['items'])],
            'cart_set' => ['type' => 'cart_set', 'productId' => AppId::encode((int) $block['variantId']), 'quantity' => (int) $block['qty']],
            // الدفع داخل الدردشة خاص بالموقع؛ في التطبيق نفتح شاشة إتمام الطلب
            'checkout' => $this->actions([['type' => 'checkout', 'labelAr' => '✅ أكمل الطلب', 'labelEn' => '✅ Checkout']]),
            'actions'  => $this->actions($block['items']),
            default    => null,
        };
    }

    /** بطاقة منتج: الحجم المختار (أو أول حجم متوفر) مع كل أحجامه */
    private function product(array $card): ?array
    {
        $available = array_values(array_filter($card['variants'], fn ($v) => $v['status'] === 'available'));
        if ($available === []) {
            return null;
        }
        $wanted = is_array($card['preselect'] ?? null) ? $card['preselect'] : [];
        $chosen = collect($available)->firstWhere('id', $wanted['variantId'] ?? 0) ?? $available[0];

        return [
            'slug'      => $card['slug'],
            'nameAr'    => $card['nameAr'],
            'nameEn'    => $card['nameEn'],
            'image'     => $card['image'],
            'productId' => AppId::encode($chosen['id']),
            'quantity'  => max(1, (int) ($wanted['qty'] ?? 1)),
            'sizes'     => array_map(fn ($v) => [
                'productId'     => AppId::encode($v['id']),
                'slug'          => $card['slug'] . '--' . $v['id'],
                'labelAr'       => AppId::digits($v['labelAr']),
                'labelEn'       => $v['labelEn'],
                'priceSyp'      => AppId::money($v['price']),
                'basePriceSyp'  => AppId::money($v['basePrice']),
                'offerPercent'  => $v['offerPercent'],
            ], $available),
        ];
    }

    private function actions(array $items): ?array
    {
        $items = array_values(array_filter(array_map(fn ($action) => $this->action($action), $items)));

        return $items === [] ? null : ['type' => 'actions', 'items' => $items];
    }

    private function action(array $a): ?array
    {
        $label = ['labelAr' => $a['labelAr'], 'labelEn' => $a['labelEn']];

        return match ($a['type']) {
            'ask'              => ['type' => 'ask'] + $label + ['text' => $a['text'], 'textEn' => $a['textEn'] ?? $a['text']] + (isset($a['pick']) ? ['pick' => (object) $a['pick']] : []),
            'open_cart'        => ['type' => 'screen', 'screen' => 'cart'] + $label,
            'checkout'         => ['type' => 'screen', 'screen' => 'checkout'] + $label,
            'navigate'         => ($screen = $this->screen((string) $a['url'])) ? ['type' => 'screen'] + $screen + $label : null,
            'link'             => ['type' => 'link', 'url' => $a['url']] + $label,
            'add_all', 'clear_cart' => ['type' => $a['type']] + $label,
            'remove_from_cart' => ['type' => 'remove_from_cart', 'productId' => AppId::encode((int) $a['variantId'])] + $label,
            'cancel_order'     => ['type' => 'cancel_order', 'orderId' => AppId::encode((int) $a['orderId'])] + $label,
            default            => null,
        };
    }

    /** رابط صفحة في الموقع → الشاشة المقابلة في التطبيق */
    private function screen(string $url): ?array
    {
        if (preg_match('/#order-(\d+)/', $url, $m)) {
            return ['screen' => 'order', 'orderId' => AppId::encode((int) $m[1])];
        }
        $path = rtrim((string) parse_url($url, PHP_URL_PATH), '/') ?: '/';

        $screen = match (true) {
            $path === '/honey-types'                    => 'honey',
            $path === '/bee-products'                   => 'hive',
            $path === '/account/orders'                 => 'orders',
            $path === '/account/addresses'              => 'addresses',
            $path === '/account'                        => 'account',
            $path === '/about'                          => 'about',
            $path === '/offers'                         => 'offers',
            $path === '/'                               => 'home',
            str_contains($url, 'mode=register')         => 'register',
            $path === (string) parse_url(route('auth.access'), PHP_URL_PATH) => 'login',
            default                                     => null,
        };

        return $screen === null ? null : ['screen' => $screen];
    }
}
