<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** مكافأة خلية مكتملة: خصم على طلب واحد. order_id فارغ = لم تُستعمل بعد */
class HiveReward extends Model
{
    protected $fillable = ['user_id', 'cycle', 'percent', 'order_id'];

    protected function casts(): array
    {
        return ['cycle' => 'integer', 'percent' => 'integer'];
    }

    /** قيمة الخصم مقرّبة لأقرب 5 ليرات (لصالح المتجر) مثل باقي أسعارنا */
    public function discountOn(float $total): float
    {
        return floor($total * $this->percent / 100 / 5) * 5;
    }
}
