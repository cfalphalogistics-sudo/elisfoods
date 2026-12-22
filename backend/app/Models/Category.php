<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'slug', 'icon', 'image', 'sort_order', 'is_active'];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    /** Absolute photo URL for the shop; `image` stays the raw path Filament edits. */
    protected $appends = ['image_url'];

    protected function imageUrl(): Attribute
    {
        return Attribute::get(fn () => $this->image
            ? (str_starts_with($this->image, 'http') ? $this->image : asset('storage/'.$this->image))
            : null);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }
}
