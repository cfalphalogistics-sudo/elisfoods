<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $fillable = [
        'category_id', 'name', 'slug', 'description', 'long_description', 'price',
        'compare_price', 'image', 'type', 'prep_time', 'rating', 'badge',
        'available', 'is_featured', 'options',
    ];

    protected $casts = [
        'price' => 'integer',
        'compare_price' => 'integer',
        'rating' => 'float',
        'available' => 'boolean',
        'is_featured' => 'boolean',
        'options' => 'array',
    ];

    /** Absolute image URL for the shop; `image` stays the raw path Filament edits. */
    protected $appends = ['image_url'];

    protected function imageUrl(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->image
                ? (str_starts_with($this->image, 'http') ? $this->image : asset('storage/'.$this->image))
                : null,
        );
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function addOns(): BelongsToMany
    {
        return $this->belongsToMany(AddOn::class);
    }

    public function variations(): HasMany
    {
        return $this->hasMany(Variation::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class);
    }

    public function approvedReviews(): HasMany
    {
        return $this->hasMany(ProductReview::class)->where('status', 'approved');
    }

    public function recalculateRating(): float
    {
        $avg = $this->approvedReviews()->avg('rating');
        $rating = $avg ? round($avg, 1) : 5.0;

        $this->update(['rating' => $rating]);

        return $rating;
    }

    public function scopeActive($query)
    {
        return $query->where('available', true);
    }
}
