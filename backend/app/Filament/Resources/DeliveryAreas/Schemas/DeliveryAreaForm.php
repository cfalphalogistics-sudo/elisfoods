<?php

namespace App\Filament\Resources\DeliveryAreas\Schemas;

use App\Filament\Support\MoneyInput;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class DeliveryAreaForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('name')
                    ->required(),
                TextInput::make('slug')
                    ->required(),
                MoneyInput::make('fee')
                    ->label('Delivery fee')
                    ->required()
                    ->default(0),
                MoneyInput::make('min_order')
                    ->label('Minimum order')
                    ->helperText('Customers in this area cannot check out below this amount.')
                    ->required()
                    ->default(0),
                Toggle::make('is_active')
                    ->required(),
            ]);
    }
}
