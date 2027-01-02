<?php

namespace App\Services\MobileApp;

use App\Models\HiveReward;
use App\Models\Order;
use App\Models\User;

/**
 * "خليتي": كل طلب وصل يعبّي خلية، ولما يكتمل القرص يكسب الزبون خصماً على طلبه القادم من التطبيق.
 * لأصحاب السعر العادي فقط: الحسابات التجارية لها أسعارها الخاصة.
 */
class AppHive
{
    public function status(User $user): array
    {
        $cells = $this->cells();
        $enabled = ! $this->isBusiness($user);
        $delivered = $enabled ? $this->delivered($user) : 0;
        $rewards = $enabled ? $this->rewards($user, $delivered) : collect();
        $ready = $rewards->firstWhere('order_id', null);
        $filled = $delivered % $cells;
        // الخلية المكتملة تبقى مكتملة على الشاشة حتى يستعمل الزبون مكافأتها أو يبدأ خلية جديدة
        $complete = $ready !== null && $filled === 0;

        return [
            'enabled'       => $enabled,
            'cells'         => $cells,
            'filled'        => $complete ? $cells : $filled,
            'ordersLeft'    => $complete ? 0 : $cells - $filled,
            'percent'       => $this->percent(),
            'ready'         => $ready === null ? null : $this->view($ready),
            'onTheWay'      => $enabled ? $user->orders()->whereNotIn('order_status', ['delivered', 'cancelled'])->count() : 0,
            'completed'     => $rewards->count(),
            'rewards'       => $rewards->sortByDesc('cycle')->map(fn (HiveReward $r) => $this->view($r))->values()->all(),
            'orders'        => $enabled ? $this->deliveredOrders($user)->latest('id')->limit($complete ? $cells : $filled)->get(['id', 'created_at'])
                ->map(fn (Order $o) => ['id' => AppId::encode($o->id), 'reference' => '#' . $o->id, 'createdAt' => $o->created_at->toIso8601ZuluString()])->all() : [],
        ];
    }

    /** المكافأة الجاهزة للاستعمال الآن (الأقدم أولاً)، أو null */
    public function ready(?User $user): ?HiveReward
    {
        return $user === null || $this->isBusiness($user) ? null
            : $this->rewards($user, $this->delivered($user))->firstWhere('order_id', null);
    }

    /** تُسجَّل المكافآت المستحقة أول ما نقرأها، فلا يلزم شيء وقت التوصيل. @return \Illuminate\Support\Collection<int, HiveReward> */
    public function rewards(User $user, ?int $delivered = null)
    {
        $earned = intdiv($delivered ?? $this->delivered($user), $this->cells());
        $have = HiveReward::where('user_id', $user->id)->orderBy('cycle')->get();
        for ($cycle = $have->count() + 1; $cycle <= $earned; $cycle++) {
            $have->push(HiveReward::firstOrCreate(['user_id' => $user->id, 'cycle' => $cycle], ['percent' => $this->percent()]));
        }

        return $have;
    }

    public function isBusiness(User $user): bool
    {
        $user->loadMissing('businessProfile');

        return (bool) $user->businessProfile?->hasTradePrices();
    }

    private function delivered(User $user): int
    {
        return $this->deliveredOrders($user)->count();
    }

    private function deliveredOrders(User $user)
    {
        return Order::where('user_id', $user->id)->where('order_status', 'delivered');
    }

    private function view(HiveReward $reward): array
    {
        return [
            'id'             => AppId::encode($reward->id),
            'percent'        => $reward->percent,
            'earnedAt'       => $reward->created_at->toIso8601ZuluString(),
            'usedInOrder'    => $reward->order_id ? '#' . $reward->order_id : null,
        ];
    }

    private function cells(): int
    {
        return max(1, (int) config('store.hive.cells', 6));
    }

    private function percent(): int
    {
        return (int) config('store.hive.percent', 15);
    }
}
