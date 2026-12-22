<?php

namespace App\Filament\Support;

use Filament\Forms\Components\TextInput;

/** Shows and accepts GH₵ while the database keeps whole pesewas. */
class MoneyInput
{
    public static function make(string $name): TextInput
    {
        return TextInput::make($name)
            ->prefix('GH₵')
            ->numeric()
            ->minValue(0)
            ->step(0.01)
            ->formatStateUsing(fn ($state) => blank($state) ? null : (float) $state / 100)
            ->dehydrateStateUsing(fn ($state) => blank($state) ? null : (int) round((float) $state * 100));
    }
}
