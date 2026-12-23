<?php

namespace App\Services\MobileApp;

use App\Models\HoneyJar;
use App\Models\OrderItem;
use App\Models\User;
use Illuminate\Support\Collection;

/** "خزانتي": مرطبانات الزبون، وكم بقي من كل واحد */
class AppJars
{
    private const MAX = 30;

    public function __construct(private readonly AppCatalog $catalog)
    {
    }

    public function list(User $user): array
    {
        $jars = $this->of($user);
        $catalog = $this->catalog->all($user);
        [$open, $finished] = $jars->partition(fn (HoneyJar $jar) => $jar->finished_at === null);

        return [
            'jars'        => $open->sortBy(fn (HoneyJar $jar) => $jar->daysLeft())->map(fn ($jar) => $this->view($jar, $catalog))->values()->all(),
            'finished'    => $finished->sortByDesc('finished_at')->take(6)->map(fn ($jar) => $this->view($jar, $catalog))->values()->all(),
            'suggestions' => $this->suggestions($user, $jars, $catalog),
        ];
    }

    public function add(User $user, int $variantId, int $spoons): array
    {
        if (! $this->catalog->all($user)->has($variantId)) {
            throw new AppError('PRODUCT_UNAVAILABLE', 404);
        }
        if (HoneyJar::where('user_id', $user->id)->whereNull('finished_at')->count() >= self::MAX) {
            throw new AppError('CABINET_FULL', 409, __('خزانتك مليانة. شيل المرطبانات اللي خلصت أول.'));
        }
        HoneyJar::create(['user_id' => $user->id, 'product_variant_id' => $variantId, 'spoons_per_day' => $spoons, 'opened_at' => now()]);

        return $this->list($user);
    }

    public function update(User $user, int $jarId, array $data): array
    {
        $jar = $this->find($user, $jarId);
        if (isset($data['spoonsPerDay']) && $data['spoonsPerDay'] !== $jar->spoons_per_day) {
            // ما أُكل حتى الآن يبقى كما هو: نعيد حساب تاريخ الفتح على المعدّل الجديد
            $left = $jar->percentLeft();
            $jar->spoons_per_day = $data['spoonsPerDay'];
            $jar->opened_at = now()->subDays((int) round($jar->totalDays() * (100 - $left) / 100));
        }
        if (isset($data['finished'])) {
            $jar->finished_at = $data['finished'] ? now() : null;
        }
        $jar->save();

        return $this->list($user);
    }

    public function remove(User $user, int $jarId): array
    {
        $this->find($user, $jarId)->delete();

        return $this->list($user);
    }

    /** @return Collection<int, HoneyJar> */
    public function of(User $user): Collection
    {
        return HoneyJar::with('variant')->where('user_id', $user->id)->latest('id')->limit(100)->get();
    }

    private function find(User $user, int $jarId): HoneyJar
    {
        return HoneyJar::with('variant')->where('user_id', $user->id)->find($jarId) ?? throw new AppError('JAR_NOT_FOUND', 404);
    }

    /** عبوات وصلت بآخر شهرين ولم تُضف للخزانة بعد */
    private function suggestions(User $user, Collection $jars, Collection $catalog): array
    {
        $have = $jars->countBy('product_variant_id');

        return OrderItem::query()->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.user_id', $user->id)->where('orders.order_status', 'delivered')->where('orders.created_at', '>', now()->subDays(60))
            ->groupBy('order_items.product_variant_id')
            ->selectRaw('order_items.product_variant_id as id, sum(order_items.quantity) as qty, max(orders.id) as last')
            ->orderByDesc('last')->get()
            ->filter(fn ($row) => $row->qty > ($have[$row->id] ?? 0) && $catalog->has($row->id))
            ->take(5)->map(fn ($row) => $this->product($catalog[$row->id]['view']))->values()->all();
    }

    private function view(HoneyJar $jar, Collection $catalog): array
    {
        $item = $catalog->get($jar->product_variant_id);

        return [
            'id'           => AppId::encode($jar->id),
            'product'      => $item ? $this->product($item['view']) + ['available' => $item['available']] : null,
            'spoonsPerDay' => $jar->spoons_per_day,
            'percentLeft'  => $jar->percentLeft(),
            'daysLeft'     => $jar->daysLeft(),
            'isLow'        => $jar->isLow(),
            'openedAt'     => $jar->opened_at->toIso8601ZuluString(),
            'finishedAt'   => $jar->finished_at?->toIso8601ZuluString(),
        ];
    }

    private function product(array $view): array
    {
        return [
            'id' => $view['id'], 'slug' => $view['slug'], 'nameAr' => $view['nameAr'], 'nameEn' => $view['nameEn'],
            'sizeLabelAr' => $view['sizeLabelAr'], 'sizeLabelEn' => $view['sizeLabelEn'], 'imageRef' => $view['images'][0]['imageRef'] ?? null,
        ];
    }
}
