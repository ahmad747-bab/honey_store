<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** جهاز يستقبل إشعارات التطبيق وهو مغلق */
class AppDevice extends Model
{
    public const WEB = 'web';
    public const EXPO = 'expo';

    protected $fillable = ['user_id', 'channel', 'address', 'address_hash', 'keys', 'locale'];

    protected function casts(): array
    {
        return ['keys' => 'array'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
