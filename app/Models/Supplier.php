<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** مورد عسل أو عبوات، وله قائمة أسعار بالكرتونة */
class Supplier extends Model
{
    protected $fillable = ['name', 'contact_name', 'phone', 'city', 'notes', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function prices(): HasMany
    {
        return $this->hasMany(SupplierPrice::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(SupplyOrder::class);
    }
}
