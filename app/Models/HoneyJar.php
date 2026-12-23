<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/** مرطبان في "خزانتي": نقدّر كم بقي منه من وزنه وعدد الملاعق باليوم */
class HoneyJar extends Model
{
    private const SPOON_GRAMS = 20;    // ملعقة طعام عسل
    private const DEFAULT_DAYS = 30;   // عبوة بلا وزن

    protected $fillable = ['user_id', 'product_variant_id', 'spoons_per_day', 'opened_at', 'finished_at'];

    protected function casts(): array
    {
        return ['spoons_per_day' => 'integer', 'opened_at' => 'datetime', 'finished_at' => 'datetime'];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function totalDays(): int
    {
        $grams = (int) $this->variant?->weight_grams;

        return $grams > 0 ? max(1, (int) ceil($grams / (self::SPOON_GRAMS * max(1, $this->spoons_per_day)))) : self::DEFAULT_DAYS;
    }

    public function daysLeft(): int
    {
        return $this->finished_at ? 0 : max(0, $this->totalDays() - (int) $this->opened_at->diffInDays(now()));
    }

    public function percentLeft(): int
    {
        return (int) round(100 * $this->daysLeft() / $this->totalDays());
    }

    /** قرب يخلص: آخر خُمس المرطبان */
    public function isLow(): bool
    {
        return $this->finished_at === null && $this->percentLeft() <= 20;
    }

    public function lowSince(): Carbon
    {
        return $this->opened_at->copy()->addDays((int) floor($this->totalDays() * 0.8));
    }
}
