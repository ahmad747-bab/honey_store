<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/** مورد عسل أو عبوات (أو منحلة من مناحل المتجر)، وله قائمة أسعار بالمرطبان وصفحة خاصة يفتحها من رابطه */
class Supplier extends Model
{
    protected $fillable = ['name', 'contact_name', 'phone', 'city', 'notes', 'is_active'];

    protected static function booted(): void
    {
        static::creating(fn (Supplier $supplier) => $supplier->token ??= Str::random(24));
    }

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
