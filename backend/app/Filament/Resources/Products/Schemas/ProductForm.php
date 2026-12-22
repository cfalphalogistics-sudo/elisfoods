<?php

namespace App\Filament\Resources\Products\Schemas;

use App\Filament\Support\MoneyInput;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Illuminate\Support\Str;

class ProductForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Basic details')
                    ->columns(2)
                    ->schema([
                        Select::make('category_id')
                            ->relationship('category', 'name')
                            ->required(),
                        TextInput::make('name')
                            ->required()
                            ->live(onBlur: true)
                            ->afterStateUpdated(function (Set $set, ?string $state, ?string $old) {
                                if (filled($state) && blank($old)) {
                                    $set('slug', Str::slug($state));
                                }
                            }),
                        TextInput::make('slug')
                            ->required()
                            ->unique('products', 'slug', ignoreRecord: true),
                        Select::make('type')
                            ->options([
                                'prepared' => 'Prepared',
                                'fried' => 'Fried',
                                'marinated' => 'Marinated',
                                'frozen' => 'Frozen',
                                'side' => 'Side',
                                'drink' => 'Drink',
                                'combo' => 'Combo',
                            ])
                            ->required(),
                        TextInput::make('prep_time')
                            ->numeric()
                            ->suffix('mins'),
                        TextInput::make('badge')
                            ->helperText('Small label on the photo, e.g. New or Bestseller.'),
                        Grid::make(2)
                            ->schema([
                                Toggle::make('available')
                                    ->required()
                                    ->default(true),
                                Toggle::make('is_featured')
                                    ->required()
                                    ->default(false),
                            ]),
                    ]),

                Section::make('Pricing')
                    ->columns(2)
                    ->schema([
                        MoneyInput::make('price')
                            ->required(),
                        MoneyInput::make('compare_price')
                            ->label('Old price')
                            ->helperText('Shown crossed out. Leave empty if there is no discount.'),
                    ]),

                Section::make('Media & descriptions')
                    ->schema([
                        FileUpload::make('image')
                            ->disk('public')
                            ->image()
                            ->directory('products')
                            ->maxSize(2048)
                            ->columnSpanFull(),
                        Textarea::make('description')
                            ->columnSpanFull(),
                        Textarea::make('long_description')
                            ->columnSpanFull(),
                    ]),

                Section::make('Add-ons & variations')
                    ->schema([
                        CheckboxList::make('addOns')
                            ->relationship('addOns', 'name')
                            ->columns(3)
                            ->searchable()
                            ->bulkToggleable(),
                        Repeater::make('variations')
                            ->relationship()
                            ->schema([
                                TextInput::make('label')
                                    ->required(),
                                MoneyInput::make('price')
                                    ->required()
                                    ->default(0)
                                    ->helperText('Replaces the product price. 0 keeps it the same.'),
                                TextInput::make('stock_quantity')
                                    ->numeric()
                                    ->default(0),
                            ])
                            ->columns(3)
                            ->addActionLabel('Add variation')
                            ->reorderable(false)
                            ->collapsible(),
                        Repeater::make('options.sizes')
                            ->label('Sizes')
                            ->schema([
                                TextInput::make('label')
                                    ->required(),
                                MoneyInput::make('price')
                                    ->label('Extra cost')
                                    ->required()
                                    ->default(0),
                            ])
                            ->columns(2)
                            ->defaultItems(0)
                            ->addActionLabel('Add size'),
                        TagsInput::make('options.spiceLevels')
                            ->label('Spice levels')
                            ->placeholder('Type a level and press Enter')
                            ->reorderable(),
                    ]),
            ]);
    }
}
