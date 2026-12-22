<?php

namespace App\Filament\Pages;

use App\Filament\Support\MoneyInput;
use App\Models\StoreSetting;
use App\Services\SmsOnlineGhService;
use BackedEnum;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Facades\Crypt;
use UnitEnum;

class ManageStoreSettings extends Page
{
    protected static string | BackedEnum | null $navigationIcon = Heroicon::OutlinedCog8Tooth;

    protected static ?string $navigationLabel = 'Store Settings';

    protected static string | UnitEnum | null $navigationGroup = 'Management';

    protected static ?int $navigationSort = 2;

    protected static ?string $slug = 'store-settings';

    protected string $view = 'filament-panels::pages.page';

    public ?array $data = [];

    public function mount(): void
    {
        $this->fillForm();
    }

    protected function fillForm(): void
    {
        $hasKey = ! empty(SmsOnlineGhService::getApiKey());

        $this->form->fill([
            'phone' => StoreSetting::get('phone', ''),
            'whatsapp' => StoreSetting::get('whatsapp', ''),
            'email' => StoreSetting::get('email', ''),
            'social_facebook' => StoreSetting::get('social_facebook', ''),
            'social_instagram' => StoreSetting::get('social_instagram', ''),
            'social_tiktok' => StoreSetting::get('social_tiktok', ''),
            'hours_open' => StoreSetting::get('hours_open', '10:00'),
            'hours_close' => StoreSetting::get('hours_close', '21:00'),
            'packaging_fee' => (int) StoreSetting::get('packaging_fee', 0),
            'free_delivery_min' => (int) StoreSetting::get('free_delivery_min', 0),
            'is_open' => filter_var(StoreSetting::get('is_open', 'true'), FILTER_VALIDATE_BOOLEAN),
            'payment_methods' => json_decode(StoreSetting::get('payment_methods', '[]'), true) ?: ['hubtel', 'cash', 'whatsapp'],
            'pickup_location' => StoreSetting::get('pickup_location', "Eli's Food Kitchen, Accra"),
            'sms_api_key' => '', // Leave blank on load so it is not exposed or wiped on save
            'sms_sender_id' => StoreSetting::get('sms_sender_id', 'ELIS FOODS'),
            'sms_daily_limit' => (int) StoreSetting::get('sms_daily_limit', 100),
        ]);
    }

    public function form(Schema $schema): Schema
    {
        $hasStoredKey = ! empty(SmsOnlineGhService::getApiKey());

        return $schema
            ->statePath('data')
            ->components([
                Section::make('Contact')
                    ->columns(2)
                    ->schema([
                        \Filament\Forms\Components\TextInput::make('phone')
                            ->tel()
                            ->required(),
                        \Filament\Forms\Components\TextInput::make('whatsapp')
                            ->tel()
                            ->required(),
                        \Filament\Forms\Components\TextInput::make('email')
                            ->email()
                            ->required(),
                    ]),

                Section::make('SMS & OTP Settings (SMSOnlineGH)')
                    ->description('Configure your SMSOnlineGH gateway credentials and safety rate limits.')
                    ->columns(3)
                    ->schema([
                        \Filament\Forms\Components\TextInput::make('sms_api_key')
                            ->label('SMSOnlineGH API Key')
                            ->password()
                            ->revealable()
                            ->placeholder($hasStoredKey ? '●●●●●●●●●●●● (API Key Saved)' : 'Enter your SMSOnlineGH API key')
                            ->helperText($hasStoredKey ? 'API key is configured. Leave blank to keep existing key.' : 'Stored securely with AES-256 encryption.'),
                        \Filament\Forms\Components\TextInput::make('sms_sender_id')
                            ->label('SMS Sender ID')
                            ->placeholder('ELIS FOODS')
                            ->maxLength(11)
                            ->helperText('Maximum 11 characters'),
                        \Filament\Forms\Components\TextInput::make('sms_daily_limit')
                            ->label('Daily System SMS Limit')
                            ->numeric()
                            ->default(100)
                            ->helperText('Maximum SMS sent per day system-wide (0 for unlimited)'),
                    ]),

                Section::make('Social links')
                    ->columns(3)
                    ->schema([
                        \Filament\Forms\Components\TextInput::make('social_facebook')
                            ->label('Facebook')
                            ->url(),
                        \Filament\Forms\Components\TextInput::make('social_instagram')
                            ->label('Instagram')
                            ->url(),
                        \Filament\Forms\Components\TextInput::make('social_tiktok')
                            ->label('TikTok')
                            ->url(),
                    ]),

                Section::make('Opening hours')
                    ->columns(2)
                    ->schema([
                        \Filament\Forms\Components\TimePicker::make('hours_open')
                            ->label('Opens at')
                            ->required(),
                        \Filament\Forms\Components\TimePicker::make('hours_close')
                            ->label('Closes at')
                            ->required(),
                    ]),

                Section::make('Store status & fees')
                    ->columns(2)
                    ->schema([
                        MoneyInput::make('packaging_fee')
                            ->label('Packaging fee')
                            ->required()
                            ->helperText('Charged for every item in the cart. 0 for none.'),
                        MoneyInput::make('free_delivery_min')
                            ->label('Free delivery from')
                            ->required()
                            ->helperText('Orders of this amount or more are delivered free. 0 turns it off.'),
                        \Filament\Forms\Components\Toggle::make('is_open')
                            ->label('Open for orders')
                            ->required(),
                    ]),

                Section::make('Payment methods')
                    ->schema([
                        \Filament\Forms\Components\CheckboxList::make('payment_methods')
                            ->label('Payment methods shown to customers')
                            ->options([
                                'hubtel' => 'Hubtel',
                                'cash' => 'Cash on delivery',
                                'whatsapp' => 'WhatsApp / manual',
                            ])
                            ->default(['hubtel', 'cash', 'whatsapp'])
                            ->required()
                            ->columns(3),
                    ]),

                Section::make('Pickup location')
                    ->schema([
                        \Filament\Forms\Components\TextInput::make('pickup_location')
                            ->label('Pickup address / location')
                            ->placeholder("Eli's Food Kitchen, Accra")
                            ->required(),
                    ]),
            ]);
    }

    public function checkSmsBalance(): void
    {
        $smsService = app(SmsOnlineGhService::class);
        $result = $smsService->getBalance();
        $dailySent = $smsService->getDailySentCount();
        $dailyLimit = SmsOnlineGhService::getDailyLimit();

        if ($result['success']) {
            Notification::make()
                ->success()
                ->title('SMSOnlineGH Balance')
                ->body("{$result['message']}\nToday's SMS dispatches: {$dailySent} / " . ($dailyLimit > 0 ? $dailyLimit : 'Unlimited'))
                ->send();
        } else {
            Notification::make()
                ->warning()
                ->title('SMS Connection / Balance Test')
                ->body($result['message'])
                ->send();
        }
    }

    public function save(): void
    {
        $data = $this->form->getState();

        foreach ($data as $key => $value) {
            if ($key === 'sms_api_key') {
                $trimmedKey = trim((string) $value);
                if (! empty($trimmedKey)) {
                    // Store new encrypted API key
                    StoreSetting::set('sms_api_key', Crypt::encryptString($trimmedKey));
                }
                // If blank, keep existing key in database
                continue;
            } elseif (is_array($value)) {
                $value = json_encode($value);
            } elseif (is_bool($value)) {
                $value = $value ? 'true' : 'false';
            }
            StoreSetting::set($key, (string) $value);
        }

        $this->getSavedNotification()?->send();
    }

    protected function getSavedNotification(): ?Notification
    {
        $title = $this->getSavedNotificationTitle();

        if (blank($title)) {
            return null;
        }

        return Notification::make()
            ->success()
            ->title($title);
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return 'Store settings saved';
    }

    public function getTitle(): string | Htmlable
    {
        return 'Store Settings';
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('checkSmsBalance')
                ->label('Check SMS Balance')
                ->icon(Heroicon::OutlinedChatBubbleLeftRight)
                ->color('info')
                ->action('checkSmsBalance'),
        ];
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                $this->getFormContentComponent(),
            ]);
    }

    public function getFormContentComponent(): Component
    {
        return Form::make([EmbeddedSchema::make('form')])
            ->id('form')
            ->livewireSubmitHandler('save')
            ->footer([
                Actions::make($this->getFormActions())
                    ->alignment('left'),
            ]);
    }

    protected function getFormActions(): array
    {
        return [
            $this->getSaveFormAction(),
        ];
    }

    protected function getSaveFormAction(): Action
    {
        return Action::make('save')
            ->label('Save settings')
            ->submit('save')
            ->keyBindings(['mod+s']);
    }
}
