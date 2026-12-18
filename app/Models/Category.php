<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    // جدول categories يحتوي created_at فقط
    public const UPDATED_AT = null;

    public const HONEY = 'honey';
    public const HIVE_PRODUCTS = 'hive-products';

    protected $table = 'categories';

    protected $fillable = [
        'name_ar',
        'name_en',
        'slug',
        'sort_order',
    ];

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'category_id');
    }

    public function getNameAttribute(): string
    {
        return app()->getLocale() === 'en' ? $this->name_en : $this->name_ar;
    }
}
