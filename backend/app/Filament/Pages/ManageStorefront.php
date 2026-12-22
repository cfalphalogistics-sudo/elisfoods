<?php

namespace App\Filament\Pages;

use App\Models\AddOn;
use App\Models\Category;
use App\Models\StorefrontSection;
use BackedEnum;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Str;
use UnitEnum;

/**
 * Edits every text, photo, link and list on the shop. Field names mirror
 * resources/storefront-defaults.json, where each tab is a top-level section.
 */
class ManageStorefront extends Page
{
    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedPaintBrush;

    protected static ?string $navigationLabel = 'Storefront Content';

    protected static ?string $title = 'Storefront Content';

    protected static string|UnitEnum|null $navigationGroup = 'Management';

    protected static ?int $navigationSort = 1;

    protected static ?string $slug = 'storefront';

    protected ?string $subheading = 'Change what customers see on the shop. Saved changes show the next time a page is opened.';

    protected string $view = 'filament-panels::pages.page';

    /** @var array<string, mixed>|null */
    public ?array $data = [];

    public function mount(): void
    {
        $content = StorefrontSection::content();

        // Built-in photos are web addresses, not uploads, so the upload boxes start empty.
        array_walk_recursive($content, function (&$value, $key) {
            if (in_array($key, ['image', 'logo'], true) && Str::startsWith((string) $value, ['http', '/'])) {
                $value = null;
            }
        });

        // An add-on deleted since the last save would otherwise block saving everything.
        $content['checkout']['suggested_add_ons'] = AddOn::where('is_active', true)
            ->whereIn('slug', $content['checkout']['suggested_add_ons'])->pluck('slug')->all();

        $this->form->fill($content);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->statePath('data')
            ->components([
                Tabs::make('Storefront')
                    ->persistTabInQueryString()
                    ->tabs([
                        Tab::make('Home')->icon(Heroicon::OutlinedHome)->statePath('home')->schema($this->homeFields()),
                        Tab::make('Menu')->icon(Heroicon::OutlinedListBullet)->statePath('menu')->schema($this->menuFields()),
                        Tab::make('Header & Footer')->icon(Heroicon::OutlinedBars3)->statePath('layout')->schema($this->layoutFields()),
                        Tab::make('Contact & FAQs')->icon(Heroicon::OutlinedPhone)->statePath('contact')->schema($this->contactFields()),
                        Tab::make('Policies & Pages')->icon(Heroicon::OutlinedDocumentText)->statePath('pages')->schema($this->pageFields()),
                        Tab::make('Cart & Checkout')->icon(Heroicon::OutlinedShoppingCart)->statePath('checkout')->schema($this->checkoutFields()),
                        Tab::make('WhatsApp')->icon(Heroicon::OutlinedChatBubbleLeftRight)->statePath('whatsapp')->schema($this->whatsappFields()),
                        Tab::make('Google & Sharing')->icon(Heroicon::OutlinedMagnifyingGlass)->statePath('seo')->schema($this->seoFields()),
                    ]),
            ]);
    }

    private function homeFields(): array
    {
        return [
            Section::make('Open / closed strip')
                ->description('Switch the shop open or closed in Store Settings.')
                ->columns(2)
                ->schema([
                    TextInput::make('open_text')->label('When open')->maxLength(120)
                        ->helperText('Leave empty to hide the strip while you are open.'),
                    TextInput::make('closed_text')->label('When closed')->required()->maxLength(120),
                ]),

            Section::make('Top banner')
                ->statePath('hero')
                ->columns(3)
                ->schema([
                    TextInput::make('eyebrow')->label('Small label')->maxLength(60)->columnSpanFull(),
                    TextInput::make('headline_start')->label('Headline, line 1')->required()->maxLength(60),
                    TextInput::make('headline_highlight')->label('Line 2 (in gold)')->maxLength(60),
                    TextInput::make('headline_end')->label('Line 3')->maxLength(60),
                    Textarea::make('body')->label('Text under the headline')->rows(2)->maxLength(300)->columnSpanFull(),
                    $this->photo('image', 'Photo')
                        ->helperText('A wide landscape photo works best (at least 1600px wide, max 5 MB). Keep the food on the right: white words sit over the left side, which is darkened so they stay readable. Leave empty for the standard photo.'),
                    ...$this->buttonFields(),
                    $this->links('links', 'Quick links under the buttons'),
                ]),

            Section::make('Category circles')
                ->description('Categories and their photos are managed in Categories.')
                ->statePath('categories')->columns(2)->schema([$this->show(), $this->sectionTitle()]),

            Section::make('Popular products')
                ->description('Products marked "Featured" show first.')
                ->statePath('popular')->columns(2)->schema([
                    $this->show(),
                    $this->sectionTitle(),
                    TextInput::make('subtitle')->maxLength(120)->columnSpanFull(),
                ]),

            Section::make('Large promo banner')
                ->statePath('freezer')
                ->columns(2)
                ->schema([
                    $this->show(),
                    TextInput::make('eyebrow')->label('Small label')->maxLength(60),
                    TextInput::make('headline')->required()->maxLength(120)->columnSpanFull(),
                    Textarea::make('body')->label('Text')->rows(2)->maxLength(300)->columnSpanFull(),
                    $this->photo('image', 'Photo')->helperText('Leave empty for the standard photo.'),
                    ...$this->buttonFields(),
                ]),

            Section::make('How it works')
                ->statePath('steps')
                ->columns(2)
                ->schema([
                    $this->show(),
                    $this->sectionTitle(),
                    Repeater::make('items')
                        ->label('Steps')
                        ->columnSpanFull()
                        ->columns(3)
                        ->reorderable()
                        ->maxItems(8)
                        ->addActionLabel('Add step')
                        ->schema([
                            Select::make('icon')->required()->options([
                                'touch_app' => 'Tap',
                                'restaurant_menu' => 'Menu',
                                'tune' => 'Options',
                                'shopping_cart' => 'Cart',
                                'payments' => 'Payment',
                                'chat' => 'Chat',
                                'skillet' => 'Cooking',
                                'local_shipping' => 'Delivery',
                                'storefront' => 'Pickup',
                                'schedule' => 'Time',
                                'verified' => 'Quality',
                                'favorite' => 'Heart',
                            ]),
                            TextInput::make('title')->required()->maxLength(40),
                            TextInput::make('text')->required()->maxLength(160),
                        ]),
                ]),

            Section::make('Combo deals')
                ->description('Shows products whose type is "Combo".')
                ->statePath('combos')->columns(2)->schema([$this->show(), $this->sectionTitle()]),
        ];
    }

    private function menuFields(): array
    {
        return [
            Section::make('Menu page')
                ->columns(2)
                ->schema([
                    TextInput::make('title_start')->label('Heading')->required()->maxLength(60),
                    TextInput::make('title_highlight')->label('Heading, red part')->maxLength(60),
                    TextInput::make('search_placeholder')->label('Search box hint')->maxLength(80),
                    TextInput::make('empty_title')->label('Heading when nothing matches')->required()->maxLength(80),
                    TextInput::make('empty_text')->label('Text when nothing matches')->maxLength(160)->columnSpanFull(),
                ]),
            Section::make('Promo box')
                ->description('Offers written here are only words. Set the real free delivery amount in Store Settings, and discounts in Coupons.')
                ->statePath('promo')
                ->columns(2)
                ->schema([
                    $this->show(),
                    TextInput::make('eyebrow')->label('Small label')->maxLength(60),
                    TextInput::make('headline')->required()->maxLength(120)->columnSpanFull(),
                    TextInput::make('button_label')->label('Button text')->maxLength(40),
                    $this->link('button_url', 'Button link'),
                ]),
            Section::make('Frozen and marinated product pages')
                ->columns(2)
                ->schema([
                    TextInput::make('storage_title')->label('Storage note')->maxLength(120)
                        ->helperText('Leave empty to hide the note.'),
                    TextInput::make('storage_text')->label('More storage advice')->maxLength(300),
                ]),
        ];
    }

    private function layoutFields(): array
    {
        return [
            Section::make('Header')->schema([
                FileUpload::make('logo')
                    ->disk('public')->directory('storefront')->image()->maxSize(1024)
                    ->helperText('A square logo works best. Leave empty for the current Eli\'s Food logo.'),
                $this->links('nav_links', 'Menu links (computers)'),
                $this->links('phone_links', 'Shortcuts at the top (phones)'),
            ]),
            Section::make('Footer')
                ->columns(2)
                ->description('Phone, email and social links come from Store Settings.')
                ->schema([
                    Textarea::make('footer_text')->label('Text under the logo')->rows(2)->maxLength(300)->columnSpanFull(),
                    Repeater::make('footer_columns')
                        ->label('Link columns')
                        ->columnSpanFull()
                        ->maxItems(2)
                        ->reorderable()
                        ->collapsible()
                        ->itemLabel(fn (array $state): ?string => $state['title'] ?? null)
                        ->addActionLabel('Add column')
                        ->schema([
                            TextInput::make('title')->required()->maxLength(40),
                            $this->links('links', 'Links'),
                        ]),
                    TextInput::make('footer_location')->label('Location')->maxLength(120),
                    TextInput::make('copyright')->maxLength(120)->helperText('The © sign and the year are added for you.'),
                ]),
        ];
    }

    private function contactFields(): array
    {
        return [
            Section::make('Contact page')
                ->columns(2)
                ->schema([
                    TextInput::make('title')->label('Page heading')->required()->maxLength(80)->columnSpanFull(),
                    TextInput::make('call_title')->label('Call box title')->required()->maxLength(40),
                    TextInput::make('whatsapp_title')->label('WhatsApp box title')->required()->maxLength(40),
                    TextInput::make('whatsapp_text')->label('WhatsApp box text')->maxLength(80),
                    TextInput::make('hours_title')->label('Hours & areas heading')->required()->maxLength(80),
                    TextInput::make('days_text')->label('Opening days')->maxLength(80),
                ]),
            Section::make('FAQs')->schema([
                TextInput::make('faq_title')->label('Heading')->required()->maxLength(80),
                Repeater::make('faqs')
                    ->label('Questions')
                    ->reorderable()
                    ->collapsible()
                    ->collapsed()
                    ->itemLabel(fn (array $state): ?string => $state['question'] ?? null)
                    ->addActionLabel('Add question')
                    ->schema([
                        TextInput::make('question')->required()->maxLength(160),
                        Textarea::make('answer')->required()->rows(3)->maxLength(1000),
                    ]),
            ]),
            Section::make('Message form')
                ->description('Messages arrive in Contact Messages.')
                ->columns(2)
                ->schema([
                    Toggle::make('form_show')->label('Show the form')->inline(false),
                    TextInput::make('form_title')->label('Heading')->required()->maxLength(80),
                    TextInput::make('form_success')->label('Thank-you message')->required()->maxLength(200)->columnSpanFull(),
                ]),
            Section::make('"We\'re closed" page')->schema([
                TextInput::make('closed_title')->label('Heading')->required()->maxLength(80),
                Textarea::make('closed_text')->label('Text')->rows(2)->maxLength(300),
            ]),
        ];
    }

    private function pageFields(): array
    {
        return [
            Repeater::make('items')
                ->label('Pages')
                ->helperText('Link to a page with /info?page= followed by its short name, for example /info?page=refunds.')
                ->reorderable(false)
                ->collapsible()
                ->collapsed()
                ->itemLabel(fn (array $state): ?string => $state['title'] ?? null)
                ->addActionLabel('Add page')
                ->columns(2)
                ->schema([
                    TextInput::make('title')->required()->maxLength(80),
                    TextInput::make('slug')->label('Short name for links')->required()->alphaDash()->distinct()->maxLength(40),
                    RichEditor::make('body')
                        ->label('Text')
                        ->required()
                        ->toolbarButtons([['bold', 'italic', 'link'], ['h2', 'h3'], ['bulletList', 'orderedList'], ['undo', 'redo']])
                        ->columnSpanFull(),
                ]),
        ];
    }

    private function checkoutFields(): array
    {
        return [
            Section::make('Cart')
                ->columns(2)
                ->schema([
                    TextInput::make('cart_empty_title')->label('Heading when empty')->required()->maxLength(80),
                    TextInput::make('cart_empty_text')->label('Text when empty')->maxLength(160),
                    Toggle::make('suggestions_show')->label('Suggest add-ons')->inline(false),
                    TextInput::make('suggestions_title')->label('Suggestions heading')->required()->maxLength(80),
                    Select::make('suggested_add_ons')
                        ->label('Add-ons to suggest')
                        ->multiple()
                        ->options(fn () => AddOn::where('is_active', true)->orderBy('name')->pluck('name', 'slug'))
                        ->columnSpanFull(),
                    TextInput::make('coupon_placeholder')->label('Promo code box hint')->maxLength(60),
                ]),
            Section::make('Payment choices')
                ->description('Switch payment methods on or off in Store Settings.')
                ->statePath('payment')
                ->columns(2)
                ->schema([
                    TextInput::make('cash_title')->label('Pay on delivery: name')->required()->maxLength(60),
                    TextInput::make('cash_text')->label('Pay on delivery: description')->maxLength(160),
                    TextInput::make('whatsapp_title')->label('WhatsApp: name')->required()->maxLength(60),
                    TextInput::make('whatsapp_text')->label('WhatsApp: description')->maxLength(160),
                    TextInput::make('hubtel_title')->label('Hubtel: name')->required()->maxLength(60),
                    TextInput::make('hubtel_text')->label('Hubtel: description')->maxLength(160),
                ]),
            Section::make('After ordering')->schema([
                TextInput::make('confirm_title')->label('Heading')->required()->maxLength(80),
                Textarea::make('confirm_text')->label('Text')->rows(2)->maxLength(300),
                Textarea::make('confirm_whatsapp_text')->label('Text for WhatsApp orders')->rows(2)->maxLength(300),
                TextInput::make('ready_time_text')->label('Ready time')->maxLength(120)->helperText('Leave empty to hide.'),
            ]),
        ];
    }

    private function whatsappFields(): array
    {
        return [
            Section::make('Chat button')->columns(2)->schema([
                TextInput::make('button_label')->label('Button text')->required()->maxLength(40),
                Textarea::make('chat_message')->label('Message it starts with')->rows(2)->maxLength(300),
                Textarea::make('preorder_message')->label('Message when you are closed')->rows(2)->maxLength(300)->columnSpanFull(),
            ]),
            Section::make('Order message')
                ->description('The order number, customer and items are added between these two lines.')
                ->columns(2)
                ->schema([
                    Textarea::make('order_intro')->label('First line')->rows(2)->maxLength(300),
                    Textarea::make('order_outro')->label('Last line')->rows(2)->maxLength(300),
                ]),
        ];
    }

    private function seoFields(): array
    {
        return [
            Section::make('How the shop appears on Google and when shared')
                ->description('Link previews on WhatsApp and Facebook update the next time the shop is released.')
                ->schema([
                    TextInput::make('title')->required()->maxLength(70)->helperText('Shown on the browser tab and as the Google heading.'),
                    Textarea::make('description')->required()->rows(2)->maxLength(170),
                    TagsInput::make('keywords'),
                    $this->photo('image', 'Sharing photo')->helperText('Shown when someone shares your link. 1200 × 630 works best.'),
                ]),
        ];
    }

    private function show(): Toggle
    {
        return Toggle::make('show')->label('Show this section')->inline(false);
    }

    private function sectionTitle(): TextInput
    {
        return TextInput::make('title')->label('Heading')->required()->maxLength(80);
    }

    private function photo(string $name, string $label): FileUpload
    {
        return FileUpload::make($name)->label($label)
            ->disk('public')->directory('storefront')->image()->maxSize(5120)->columnSpanFull();
    }

    private function link(string $name, string $label): TextInput
    {
        return TextInput::make($name)
            ->label($label)
            ->datalist(fn () => self::linkSuggestions())
            // Also keeps javascript: and other odd addresses off the shop.
            ->regex('~^(/(?!/)|https?://|tel:|mailto:)\S*$~i')
            ->validationMessages(['regex' => 'Start with / for a page on the shop, or https:// for another website.']);
    }

    /** @return array<int, Component> */
    private function buttonFields(): array
    {
        return [
            Section::make('Buttons')->columnSpanFull()->columns(2)->compact()->schema([
                TextInput::make('primary_label')->label('Main button text')->maxLength(40),
                $this->link('primary_url', 'Main button link'),
                TextInput::make('secondary_label')->label('Second button text')->maxLength(40),
                $this->link('secondary_url', 'Second button link'),
            ]),
        ];
    }

    private function links(string $name, string $label): Repeater
    {
        return Repeater::make($name)
            ->label($label)
            ->columns(2)
            ->columnSpanFull()
            ->reorderable()
            ->maxItems(10)
            ->defaultItems(0)
            ->addActionLabel('Add link')
            ->schema([
                TextInput::make('label')->label('Text')->required()->maxLength(40),
                $this->link('url', 'Link')->required(),
            ]);
    }

    /** @return array<int, string> */
    private static function linkSuggestions(): array
    {
        return once(fn () => [
            '/', '/menu', '/track', '/contact', '/cart', '/account',
            ...Category::where('is_active', true)->where('slug', '!=', 'all')->orderBy('sort_order')
                ->pluck('slug')->map(fn ($slug) => "/menu?category={$slug}"),
            ...array_map(fn ($page) => "/info?page={$page['slug']}", StorefrontSection::content()['pages']['items']),
        ]);
    }

    public function save(): void
    {
        foreach ($this->form->getState() as $key => $data) {
            StorefrontSection::updateOrCreate(['key' => $key], ['data' => $data]);
        }

        Notification::make()->success()->title('Storefront saved')->send();
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('viewShop')
                ->label('View shop')
                ->icon(Heroicon::OutlinedArrowTopRightOnSquare)
                ->color('gray')
                ->url(config('app.frontend_url') ?: 'https://elisfoodsgh.com', shouldOpenInNewTab: true),
        ];
    }

    public function content(Schema $schema): Schema
    {
        return $schema->components([
            Form::make([EmbeddedSchema::make('form')])
                ->id('form')
                ->livewireSubmitHandler('save')
                ->footer([
                    Actions::make([
                        Action::make('save')->label('Save changes')->submit('save')->keyBindings(['mod+s']),
                    ])->sticky(),
                ]),
        ]);
    }
}
