<?php

namespace App\Filament\Resources\Coupons\Schemas;

use App\Filament\Support\MoneyInput;
use Filament\Forms\Components\Select;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Schema;

class CouponForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('code')
                    ->required()
                    ->unique('coupons', 'code', ignoreRecord: true)
                    ->helperText('What customers type in the cart. Saved in capitals.'),
                Select::make('type')
                    ->options([
                        'percent' => 'Percentage off',
                        'fixed' => 'Amount off',
                        'free_delivery' => 'Free delivery',
                    ])
                    ->live()
                    ->required(),
                TextInput::make('value')
                    ->label(fn (Get $get) => $get('type') === 'fixed' ? 'Amount off' : 'Percentage off')
                    ->prefix(fn (Get $get) => $get('type') === 'fixed' ? 'GH₵' : null)
                    ->suffix(fn (Get $get) => $get('type') === 'fixed' ? null : '%')
                    ->hidden(fn (Get $get) => $get('type') === 'free_delivery')
                    ->required()
                    ->numeric()
                    ->minValue(0)
                    ->maxValue(fn (Get $get) => $get('type') === 'percent' ? 100 : null)
                    // Stored as pesewas for "fixed", as a whole percentage otherwise.
                    ->formatStateUsing(fn (Get $get, $state) => $get('type') === 'fixed' ? (int) $state / 100 : $state)
                    ->dehydrateStateUsing(fn (Get $get, $state) => (int) round((float) $state * ($get('type') === 'fixed' ? 100 : 1)))
                    ->default(0),
                MoneyInput::make('min_order')
                    ->label('Minimum order')
                    ->required()
                    ->default(0),
                TextInput::make('usage_limit')
                    ->numeric(),
                TextInput::make('usage_count')
                    ->required()
                    ->numeric()
                    ->default(0),
                DateTimePicker::make('expires_at'),
                Toggle::make('is_active')
                    ->default(true)
                    ->required(),
            ]);
    }
}
