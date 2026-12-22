<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * The owner's edits to one part of the shop (home, menu, layout, ...),
 * merged over resources/storefront-defaults.json.
 */
class StorefrontSection extends Model
{
    protected $fillable = ['key', 'data'];

    protected $casts = ['data' => 'array'];

    /** @return array<string, array<string, mixed>> */
    public static function defaults(): array
    {
        return json_decode(file_get_contents(resource_path('storefront-defaults.json')), true, flags: JSON_THROW_ON_ERROR);
    }

    /** @return array<string, array<string, mixed>> every section, edits applied */
    public static function content(): array
    {
        $saved = static::pluck('data', 'key');

        return collect(static::defaults())
            ->map(fn (array $defaults, string $key) => static::merge($defaults, $saved[$key] ?? []))
            ->all();
    }

    private static function merge(array $defaults, array $saved): array
    {
        foreach ($defaults as $key => $default) {
            if (! array_key_exists($key, $saved)) {
                continue;
            }
            $value = $saved[$key];

            $defaults[$key] = match (true) {
                is_array($default) && ! array_is_list($default) => static::merge($default, (array) $value),
                is_array($default) => array_values((array) $value),
                is_bool($default) => (bool) $value,
                // A cleared photo goes back to the default one; cleared text stays empty.
                in_array($key, ['image', 'logo'], true) => $value ?: $default,
                default => (string) $value,
            };
        }

        return $defaults;
    }
}
