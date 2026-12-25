<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** جوال يستقبل تنبيهات الموقع وهو مغلق. owner = لمن: المورد، المندوب، الزبون، أو طلب واحد (من رابط التتبّع) */
class PageDevice extends Model
{
    protected $fillable = ['owner', 'owner_id', 'address', 'address_hash', 'keys', 'locale'];

    protected function casts(): array
    {
        return ['keys' => 'array'];
    }
}
