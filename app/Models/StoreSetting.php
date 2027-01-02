<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** إعداد يغيّره الأدمن من اللوحة. مثال: sham_cash */
class StoreSetting extends Model
{
    protected $table = 'store_settings';
    protected $primaryKey = 'name';
    protected $keyType = 'string';
    public $incrementing = false;
    protected $fillable = ['name', 'value'];

    protected function casts(): array
    {
        return ['value' => 'array'];
    }
}
