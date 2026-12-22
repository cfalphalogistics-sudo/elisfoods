<?php

namespace App\Filament\Resources\ContactMessages;

use App\Filament\Resources\ContactMessages\Pages\ListContactMessages;
use App\Models\ContactMessage;
use BackedEnum;
use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Actions\ViewAction;
use Filament\Infolists\Components\TextEntry;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;
use UnitEnum;

class ContactMessageResource extends Resource
{
    protected static ?string $model = ContactMessage::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedEnvelope;

    protected static ?string $navigationLabel = 'Contact Messages';

    protected static string|UnitEnum|null $navigationGroup = 'Management';

    protected static ?int $navigationSort = 4;

    public static function getNavigationBadge(): ?string
    {
        return (string) ContactMessage::whereNull('handled_at')->count() ?: null;
    }

    // Messages come from the shop's contact form only.
    public static function canCreate(): bool
    {
        return false;
    }

    public static function infolist(Schema $schema): Schema
    {
        return $schema->components([
            TextEntry::make('name'),
            TextEntry::make('contact')->label('Phone or email')->copyable(),
            TextEntry::make('created_at')->label('Received')->dateTime(),
            TextEntry::make('message')->columnSpanFull()->extraAttributes(['style' => 'white-space: pre-wrap']),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                TextColumn::make('name')->weight('bold')->searchable(),
                TextColumn::make('contact')->label('Phone or email')->copyable()->searchable(),
                TextColumn::make('message')->limit(70)->searchable(),
                TextColumn::make('status')
                    ->badge()
                    ->state(fn (ContactMessage $record) => $record->handled_at ? 'Done' : 'New')
                    ->color(fn (string $state) => $state === 'New' ? 'warning' : 'success'),
                TextColumn::make('created_at')->label('Received')->since()->sortable(),
            ])
            ->filters([
                TernaryFilter::make('handled_at')->label('Done')->nullable(),
            ])
            ->recordActions([
                ViewAction::make(),
                Action::make('toggleHandled')
                    ->label(fn (ContactMessage $record) => $record->handled_at ? 'Mark as new' : 'Mark as done')
                    ->icon(Heroicon::OutlinedCheck)
                    ->action(fn (ContactMessage $record) => $record->update(['handled_at' => $record->handled_at ? null : now()])),
                DeleteAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return ['index' => ListContactMessages::route('/')];
    }
}
