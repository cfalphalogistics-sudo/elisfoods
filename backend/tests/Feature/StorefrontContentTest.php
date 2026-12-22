<?php

namespace Tests\Feature;

use App\Filament\Pages\ManageStorefront;
use App\Filament\Pages\ManageStoreSettings;
use App\Filament\Resources\ContactMessages\Pages\ListContactMessages;
use App\Filament\Resources\Coupons\Pages\CreateCoupon;
use App\Filament\Resources\Coupons\Pages\EditCoupon;
use App\Filament\Resources\DeliveryAreas\Pages\EditDeliveryArea;
use App\Filament\Resources\ProductReviews\Pages\ListProductReviews;
use App\Filament\Resources\Products\Pages\EditProduct;
use App\Filament\Resources\Products\Pages\ViewProduct;
use App\Models\Category;
use App\Models\ContactMessage;
use App\Models\Coupon;
use App\Models\DeliveryArea;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\StorefrontSection;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class StorefrontContentTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true])->save();
        $this->actingAs($admin);
    }

    public function test_shop_and_api_share_the_same_defaults(): void
    {
        $shopCopy = base_path('../customer-website/src/lib/storefront-defaults.json');
        if (! file_exists($shopCopy)) {
            $this->markTestSkipped('Shop source is not present.');
        }

        $this->assertJsonFileEqualsJsonFile(resource_path('storefront-defaults.json'), $shopCopy);
    }

    public function test_edits_are_merged_over_the_defaults(): void
    {
        StorefrontSection::updateOrCreate(['key' => 'home'], ['data' => [
            'hero' => ['headline_start' => 'Akwaaba.', 'eyebrow' => null, 'image' => 'storefront/hero.jpg'],
            'freezer' => ['image' => null],
        ]]);
        StorefrontSection::create(['key' => 'contact', 'data' => ['faqs' => []]]);
        StorefrontSection::create(['key' => 'pages', 'data' => ['items' => [
            ['slug' => 'about', 'title' => 'About', 'body' => '<p onclick="x()">Hi<script>alert(1)</script></p>'],
        ]]]);

        $json = $this->getJson('/api/storefront')->assertOk()->json();

        $this->assertSame('Akwaaba.', $json['home']['hero']['headline_start']);
        $this->assertSame('', $json['home']['hero']['eyebrow']);
        $this->assertSame('Perfectly Seasoned.', $json['home']['hero']['headline_highlight']);
        $this->assertStringStartsWith('http', $json['home']['hero']['image']);
        $this->assertStringContainsString('unsplash', $json['home']['freezer']['image']);
        $this->assertSame([], $json['contact']['faqs']);
        $this->assertSame('<p>Hi</p>', $json['pages']['items'][0]['body']);
    }

    public function test_saving_untouched_admin_form_changes_nothing_on_the_shop(): void
    {
        $this->seed();
        $this->actingAsAdmin();
        $before = $this->getJson('/api/storefront')->json();

        Livewire::test(ManageStorefront::class)->assertOk()->call('save')->assertHasNoErrors();

        $after = $this->getJson('/api/storefront')->json();
        sort($before['checkout']['suggested_add_ons']);
        sort($after['checkout']['suggested_add_ons']);
        $this->assertEquals($before, $after);
    }

    public function test_admin_can_edit_content_but_not_add_unsafe_links(): void
    {
        $this->actingAsAdmin();

        Livewire::test(ManageStorefront::class)
            ->set('data.home.hero.headline_start', 'Hot & Fresh.')
            ->set('data.home.combos.show', false)
            ->call('save')->assertHasNoErrors();

        $home = $this->getJson('/api/storefront')->json('home');
        $this->assertSame('Hot & Fresh.', $home['hero']['headline_start']);
        $this->assertFalse($home['combos']['show']);

        Livewire::test(ManageStorefront::class)
            ->set('data.home.hero.primary_url', 'javascript:alert(1)')
            ->call('save')->assertHasErrors('data.home.hero.primary_url');
    }

    public function test_saving_store_settings_keeps_the_fees(): void
    {
        $this->seed();
        $this->actingAsAdmin();
        StoreSetting::set('free_delivery_min', '40000');

        Livewire::test(ManageStoreSettings::class)
            ->assertSet('data.packaging_fee', 5)
            ->call('save')->assertHasNoErrors();

        $this->assertSame('500', StoreSetting::get('packaging_fee'));
        $this->assertSame('40000', StoreSetting::get('free_delivery_min'));
    }

    public function test_admin_forms_use_cedis_and_round_trip(): void
    {
        $this->seed();
        $this->actingAsAdmin();

        $area = DeliveryArea::where('slug', 'lashibi')->first();
        Livewire::test(EditDeliveryArea::class, ['record' => $area->id])
            ->assertSet('data.fee', 20)->set('data.fee', 22.5)->call('save')->assertHasNoErrors();
        $this->assertSame(2250, $area->refresh()->fee);

        Livewire::test(CreateCoupon::class)
            ->set('data.code', 'tenoff')->set('data.type', 'fixed')->set('data.value', 10)
            ->call('create')->assertHasNoErrors();
        $coupon = Coupon::where('code', 'TENOFF')->firstOrFail();
        $this->assertSame(1000, $coupon->value);
        Livewire::test(EditCoupon::class, ['record' => $coupon->id])
            ->assertSet('data.value', 10)->call('save')->assertHasNoErrors();
        $this->assertSame(1000, $coupon->refresh()->value);

        $product = Product::whereNotNull('options')->first();
        $product->update(['compare_price' => null]);
        $before = $product->only('price', 'compare_price', 'options');
        Livewire::test(EditProduct::class, ['record' => $product->id])->call('save')->assertHasNoErrors();
        $this->assertEquals($before, $product->refresh()->only('price', 'compare_price', 'options'));
        Livewire::test(ViewProduct::class, ['record' => $product->id])->assertOk();
    }

    public function test_contact_form_reaches_the_admin_inbox(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/contact', ['name' => 'Ama', 'contact' => '0240000000', 'message' => 'Do you cater?'])->assertCreated();
        $this->postJson('/api/contact', ['name' => 'Ama'])->assertUnprocessable();

        $this->assertSame(1, auth()->user()->notifications()->count());
        Livewire::test(ListContactMessages::class)
            ->assertCanSeeTableRecords(ContactMessage::all())
            ->callTableAction('toggleHandled', ContactMessage::first());
        $this->assertNotNull(ContactMessage::first()->handled_at);
    }

    public function test_ratings_come_with_a_review_count_and_reviews_can_be_edited(): void
    {
        $category = Category::create(['name' => 'Fish', 'slug' => 'fish', 'sort_order' => 1, 'is_active' => true]);
        $product = Product::create(['name' => 'Tilapia', 'slug' => 'tilapia', 'price' => 100, 'type' => 'prepared', 'category_id' => $category->id]);
        $this->getJson('/api/products')->assertJsonPath('data.0.reviews_count', 0);

        $review = ProductReview::create(['product_id' => $product->id, 'customer_name' => 'Kofi', 'rating' => 4, 'status' => 'approved']);
        $this->getJson('/api/products/tilapia')->assertJsonPath('reviews_count', 1);

        $this->actingAsAdmin();
        Livewire::test(ListProductReviews::class)->mountTableAction('edit', $review)->assertOk();
    }
}
