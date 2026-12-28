<?php

namespace App\Services\MobileApp;

use App\Models\AppDevice;
use App\Models\Offer;
use App\Models\Order;
use App\Models\OrderStatusEvent;
use App\Models\User;
use App\Services\Notify\BrowserPush;
use App\Services\Store\ShamCash;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * يرسل الإشعار لأجهزة الزبون والتطبيق مغلق. النصوص نفسها من AppNotifications.
 * القناتان: web = Web Push مباشرة (الآيفون والمتصفح)، و expo = خدمة Expo لملف APK.
 */
class AppPush
{
    private const EXPO_URL = 'https://exp.host/--/api/v2/push/send';

    public function __construct(
        private readonly AppNotifications $notifications,
        private readonly AppAccount $account,
        private readonly AppCatalog $catalog,
        private readonly BrowserPush $browsers,
    ) {
    }

    public function register(User $user, string $channel, string $address, ?array $keys, string $locale): void
    {
        // الجهاز نفسه مع حساب آخر: ينتقل للحساب الحالي
        AppDevice::updateOrCreate(
            ['address_hash' => hash('sha256', $address)],
            ['user_id' => $user->id, 'channel' => $channel, 'address' => $address, 'keys' => $keys, 'locale' => $locale],
        );
    }

    public function forget(User $user, string $address): void
    {
        AppDevice::where('user_id', $user->id)->where('address_hash', hash('sha256', $address))->delete();
    }

    /** تغيّرت حالة طلب */
    public function orderChanged(int $eventId): void
    {
        $event = OrderStatusEvent::with('order.user')->find($eventId);
        if ($event?->status === 'pending' && $event->order) {
            $this->newOrder($event->order);
        }
        if ($event?->status === 'cancelled' && $event->note === 'customer' && $event->order) {
            $this->refundDue($event->order);
        }
        $customer = $event?->order?->user;
        // الزبون نفسه أنشأ الطلب أو ألغاه الآن والتطبيق بيده: لا داعي لإشعار
        if (! $customer || $event->status === 'pending' || $event->note === 'customer') {
            return;
        }
        $this->sendNewest($customer, 'order_' . $event->status, AppId::encode($event->order_id));
        if ($event->status === 'delivered') {
            $this->sendNewest($customer, 'hive_ready');
        }
    }

    /** طلب جديد: يرن موبايل كل أدمن مفعّل للإشعارات */
    private function newOrder(Order $order): void
    {
        $devices = AppDevice::whereHas('user', fn ($q) => $q->where('role', 'admin')->where('is_active', true))->get();
        $total = number_format((float) $order->total_price);
        $this->send($devices, [
            'id'      => 'admin-order-' . $order->id, 'type' => 'admin_new_order', 'relatedEntityType' => null, 'relatedEntityId' => (string) $order->id,
            'titleAr' => "طلب جديد #{$order->id} 🐝", 'titleEn' => "New order #{$order->id} 🐝",
            'bodyAr'  => implode('، ', array_filter([$order->user?->full_name, $order->address?->city, "{$total} ليرة"])), 'bodyEn' => implode(', ', array_filter([$order->user?->full_name, "{$total} SYP"])),
        ]);
    }

    /** زبون لغى طلبه وكان دافعه أو محوّل: الأدمن يعرف كم يرجّع ولمين */
    private function refundDue(Order $order): void
    {
        $refund = app(ShamCash::class)->refund($order);
        if (! in_array($refund, [ShamCash::OWED, ShamCash::CHECK], true)) {
            return;
        }
        $amount = number_format((float) $order->payment->amount);
        $this->send(AppDevice::whereHas('user', fn ($q) => $q->where('role', 'admin')->where('is_active', true))->get(), [
            'id'      => 'admin-refund-' . $order->id, 'type' => 'admin_new_order', 'relatedEntityType' => null, 'relatedEntityId' => (string) $order->id,
            'titleAr' => "انلغى الطلب #{$order->id} ومصاريه لازم ترجع 💸", 'titleEn' => "Order #{$order->id} was cancelled: money to return 💸",
            'bodyAr'  => implode('، ', array_filter([$order->user?->full_name, "{$amount} ليرة", $refund === ShamCash::CHECK ? 'شيّك حسابك إذا وصلت' : null])), 'bodyEn' => implode(', ', array_filter([$order->user?->full_name, "{$amount} SYP"])),
        ]);
    }

    /** زبون بعت تحويل شام كاش: الأدمن يشيّك حسابه */
    public function transferSent(int $orderId): void
    {
        $order = Order::with('user')->find($orderId);
        $devices = AppDevice::whereHas('user', fn ($q) => $q->where('role', 'admin')->where('is_active', true))->get();
        if (! $order || $devices->isEmpty()) {
            return;
        }
        $total = number_format((float) $order->total_price);
        $this->send($devices, [
            'id'      => 'admin-payment-' . $orderId, 'type' => 'admin_new_order', 'relatedEntityType' => null, 'relatedEntityId' => (string) $orderId,
            'titleAr' => "تحويل شام كاش للطلب #{$orderId} 💸", 'titleEn' => "Sham Cash transfer for order #{$orderId} 💸",
            'bodyAr'  => implode('، ', array_filter([$order->user?->full_name, "{$total} ليرة", 'شيّك حسابك وأكّد'])), 'bodyEn' => implode(', ', array_filter([$order->user?->full_name, "{$total} SYP"])),
        ]);
    }

    /** @param string $type payment_confirmed أو payment_not_found أو payment_refunded */
    public function transferAnswered(int $orderId, string $type): void
    {
        if ($customer = Order::with('user')->find($orderId)?->user) {
            $this->sendNewest($customer, $type, AppId::encode($orderId));
        }
    }

    public function courierArrived(int $orderId, User $customer): void
    {
        $this->sendNewest($customer, 'courier_arrived', AppId::encode($orderId));
    }

    /** المندوب كان معه عدة طلبات، وهلأ توجّه لهذا الزبون بالذات */
    public function courierHeading(int $orderId, User $customer): void
    {
        if (! ($this->account->preferences($customer)['notificationCategories']['delivery'] ?? true)) {
            return;
        }
        $this->send(AppDevice::where('user_id', $customer->id)->get(), [
            'id'      => "heading-{$orderId}", 'type' => 'order_out_for_delivery', 'relatedEntityType' => 'order', 'relatedEntityId' => AppId::encode($orderId),
            'titleAr' => 'المندوب جاي لعندك هلأ 🚚', 'titleEn' => 'Your courier is coming to you now 🚚',
            'bodyAr'  => "الطلب #{$orderId}: افتح التتبع لتشوفه عالخريطة.", 'bodyEn' => "Order #{$orderId}: open tracking to see the courier on the map.",
        ]);
    }

    /** قرار المتجر بخصوص الحساب التجاري */
    public function businessReviewed(User $user): void
    {
        foreach (['business_approved', 'business_info', 'business_rejected'] as $type) {
            $this->sendNewest($user, $type);
        }
    }

    public function supportReplied(User $user): void
    {
        $this->sendNewest($user, 'support_reply');
    }

    /** عرض ملكي جديد: لكل من يقدر يستعمله ولم يوقف إشعارات العروض، بدون كشف المنتج */
    public function royalOffer(int $offerId): void
    {
        if (! Offer::find($offerId)?->isRunning()) {
            return;
        }
        $devices = AppDevice::with('user')->get()->filter(fn (AppDevice $d) => ! $this->catalog->hasTradePrices($d->user)
            && ($this->account->preferences($d->user)['notificationCategories']['offers'] ?? true));
        $this->send($devices, [
            'id'      => 'royal-' . $offerId, 'type' => 'royal_offer', 'relatedEntityType' => null, 'relatedEntityId' => null,
            'titleAr' => 'في عرض ملكي مخبّى 👑', 'titleEn' => 'A royal offer is hiding 👑',
            'bodyAr'  => 'افتح التطبيق وهزّ موبايلك لتكشفه قبل ما يخلص الوقت.', 'bodyEn' => 'Open the app and shake your phone before time runs out.',
        ]);
    }

    /** إشعار واحد لزبون: نرسله فقط إذا كان ظاهراً في صفحة إشعاراته (فيحترم إعداداته) */
    public function sendNewest(User $user, string $type, ?string $entityId = null): int
    {
        $devices = AppDevice::where('user_id', $user->id)->get();
        if ($devices->isEmpty()) {
            return 0;
        }
        $item = collect($this->notifications->list($user, null, null, 100)['notifications'])
            ->first(fn ($n) => $n['type'] === $type && $n['readAt'] === null && ($entityId === null || $n['relatedEntityId'] === $entityId));

        return $item ? $this->send($devices, $item) : 0;
    }

    /** @param Collection<int, AppDevice> $devices @return int عدد الأجهزة التي قبلت خدمتها الإشعار */
    public function send(Collection $devices, array $item): int
    {
        return $this->browsers->send($devices->where('channel', AppDevice::WEB), fn (AppDevice $d) => $this->message($d, $item))
            + $devices->where('channel', AppDevice::EXPO)->chunk(100)->sum(fn (Collection $phones) => $this->toExpo($phones->values(), $item));
    }

    /** @param Collection<int, AppDevice> $devices */
    private function toExpo(Collection $devices, array $item): int
    {
        try {
            $answer = Http::timeout(6)->connectTimeout(4)->acceptJson()->post(self::EXPO_URL, $devices->map(fn (AppDevice $d) => $this->expoMessage($d, $item))->all());
        } catch (ConnectionException) {
            $answer = null;
        }

        return $this->settleExpo($devices, $answer);
    }

    /** @param Collection<int, AppDevice> $devices */
    private function settleExpo(Collection $devices, ?Response $answer): int
    {
        $tickets = (array) ($answer?->json('data') ?? []);
        $accepted = 0;
        foreach ($devices as $i => $device) {
            $error = $tickets[$i]['details']['error'] ?? null;
            if (($tickets[$i]['status'] ?? '') === 'ok') {
                $accepted++;
            } elseif ($error === 'DeviceNotRegistered') {
                $device->delete();
            } else {
                Log::warning('App push failed', ['device' => $device->id, 'status' => $error ?? 'no answer from Expo']);
            }
        }

        return $accepted;
    }

    private function message(AppDevice $device, array $item): array
    {
        $lang = $device->locale === 'en' ? 'En' : 'Ar';

        return [
            'title' => $item["title{$lang}"], 'body' => $item["body{$lang}"], 'tag' => $item['id'],
            'dir'   => $lang === 'Ar' ? 'rtl' : 'ltr', 'path' => $this->path($item),
        ];
    }

    private function expoMessage(AppDevice $device, array $item): array
    {
        $message = $this->message($device, $item);

        return [
            'to'    => $device->address, 'title' => $message['title'], 'body' => $message['body'], 'data' => ['path' => $message['path']],
            'sound' => 'default', 'priority' => 'high', 'channelId' => 'orders',
        ];
    }

    /** الشاشة التي يفتحها الضغط على الإشعار */
    private function path(array $item): string
    {
        return match (true) {
            $item['type'] === 'royal_offer'        => '/royal',
            $item['type'] === 'hive_ready'         => '/hive',
            $item['type'] === 'jar_low'            => '/cabinet',
            $item['type'] === 'courier_order'      => '/delivery-dashboard',
            $item['type'] === 'admin_new_order'    => "/admin-orders?order={$item['relatedEntityId']}",
            $item['relatedEntityType'] === 'order' => "/order-tracking?orderId={$item['relatedEntityId']}",
            default                                => '/home',
        };
    }
}
