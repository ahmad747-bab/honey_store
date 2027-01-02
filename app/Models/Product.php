<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    // جدول products يحتوي created_at فقط
    public const UPDATED_AT = null;

    protected $table = 'products';

    protected $fillable = [
        'category_id',
        'slug',
        'name_ar',
        'name_en',
        'benefits_ar',
        'benefits_en',
        'specs_ar',
        'specs_en',
        'image_url',
        'detail_image_url',
        'is_active',
        'sort_order',
    ];

    /**
     * الفوائد والمواصفات مخزّنة كـ JSON: [{"label": "...", "text": "..."}, ...]
     */
    protected function casts(): array
    {
        return [
            'is_active'   => 'boolean',
            'benefits_ar' => 'array',
            'benefits_en' => 'array',
            'specs_ar'    => 'array',
            'specs_en'    => 'array',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'product_id')->orderBy('sort_order')->orderBy('id');
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class, 'product_id');
    }

    /** العروض السارية الآن (للتحميل المسبق مع الكتالوج والطلب) */
    public function runningOffers(): HasMany
    {
        return $this->offers()->running();
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function scopeInCategory(Builder $query, string $slug): Builder
    {
        return $query->whereHas('category', fn ($q) => $q->where('slug', $slug));
    }

    public function getNameAttribute(): string
    {
        return app()->getLocale() === 'en' ? $this->name_en : $this->name_ar;
    }
}
