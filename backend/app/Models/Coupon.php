<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = ['code', 'type', 'value', 'min_order', 'usage_limit', 'usage_count', 'expires_at', 'is_active'];

    protected $casts = [
        'value' => 'integer',
        'min_order' => 'integer',
        'usage_limit' => 'integer',
        'usage_count' => 'integer',
        'expires_at' => 'datetime',
        'is_active' => 'boolean',
    ];

    /** Codes are looked up in capitals, so store them that way. */
    protected function code(): Attribute
    {
        return Attribute::set(fn (?string $value) => strtoupper(trim((string) $value)));
    }

    /** Active, unexpired and under its usage limit. */
    public function scopeRedeemable(Builder $query, string $code): void
    {
        $query->where('code', strtoupper(trim($code)))
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->where(fn ($q) => $q->whereNull('usage_limit')->orWhereColumn('usage_count', '<', 'usage_limit'));
    }
}
