<?php

namespace Tests\Feature\Api;

use App\Models\AddOn;
use App\Models\Coupon;
use App\Models\DeliveryArea;
use App\Models\Order;
use App\Models\Product;
use App\Models\StoreSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PricingTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->product = Product::create([
            'name' => 'Fried Turkey', 'slug' => 'fried-turkey', 'price' => 10000, 'type' => 'prepared',
            'options' => ['sizes' => [['label' => 'Large', 'price' => 2500]], 'spiceLevels' => []],
        ]);
        DeliveryArea::create(['name' => 'Osu', 'slug' => 'osu', 'fee' => 2500, 'min_order' => 5000, 'is_active' => true]);
        StoreSetting::set('payment_methods', '["cash"]');
        StoreSetting::set('packaging_fee', '0');
    }

    private function cart(array $overrides = []): array
    {
        return array_replace([
            'items' => [['product_id' => $this->product->id, 'name' => 'Fried Turkey', 'quantity' => 2]],
            'method' => 'delivery',
            'area' => 'osu',
        ], $overrides);
    }

    private function order(array $overrides = []): array
    {
        return array_replace([
            'items' => $this->cart()['items'],
            'customer' => ['name' => 'Ama', 'phone' => '0240000000', 'method' => 'delivery', 'address' => 'Osu', 'area' => 'osu'],
            'payment_method' => 'cash',
        ], $overrides);
    }

    public function test_quote_follows_admin_fees(): void
    {
        $this->postJson('/api/cart/quote', $this->cart())->assertOk()
            ->assertJson(['subtotal' => 20000, 'packaging_fee' => 0, 'delivery_fee' => 2500, 'total' => 22500, 'problems' => []]);

        StoreSetting::set('packaging_fee', '300');
        DeliveryArea::first()->update(['fee' => 4000]);

        $this->postJson('/api/cart/quote', $this->cart())
            ->assertJson(['packaging_fee' => 600, 'delivery_fee' => 4000, 'total' => 24600]);
    }

    public function test_quote_prices_sizes_variations_and_add_ons_from_the_database(): void
    {
        $shito = AddOn::create(['name' => 'Shito', 'slug' => 'shito', 'category' => 'sauce', 'price' => 500, 'is_active' => true]);
        $this->product->variations()->create(['label' => '1kg', 'price' => 8000]);
        $item = ['product_id' => $this->product->id, 'name' => 'x', 'quantity' => 1];

        $this->postJson('/api/cart/quote', $this->cart(['items' => [
            $item + ['size' => 'Large', 'add_ons' => [['id' => $shito->id, 'name' => 'Shito']]],
            $item + ['variation_label' => '1kg'],
        ]]))->assertJson(['subtotal' => 20500, 'add_ons_total' => 500]);
    }

    public function test_delivery_fee_is_unknown_until_an_area_is_chosen(): void
    {
        $this->postJson('/api/cart/quote', $this->cart(['area' => null]))
            ->assertJson(['delivery_fee' => null, 'total' => 20000]);
    }

    public function test_free_delivery_threshold(): void
    {
        StoreSetting::set('free_delivery_min', '20000');

        $this->postJson('/api/cart/quote', $this->cart())->assertJson(['delivery_fee' => 0, 'total' => 20000]);
    }

    public function test_any_admin_coupon_works_and_minimum_is_enforced(): void
    {
        Coupon::create(['code' => 'xmas', 'type' => 'fixed', 'value' => 1500, 'min_order' => 15000, 'is_active' => true]);

        $this->postJson('/api/cart/quote', $this->cart(['coupon_code' => 'XMAS']))
            ->assertJson(['discount' => 1500, 'coupon' => 'XMAS', 'total' => 21000]);

        Coupon::first()->update(['min_order' => 50000]);
        $response = $this->postJson('/api/cart/quote', $this->cart(['coupon_code' => 'xmas']))
            ->assertJson(['discount' => 0, 'coupon' => null]);
        $this->assertStringContainsString('500.00', $response->json('coupon_message'));
    }

    public function test_order_ignores_tampered_prices_and_counts_the_coupon(): void
    {
        Coupon::create(['code' => 'TEN', 'type' => 'percent', 'value' => 10, 'usage_limit' => 1, 'is_active' => true]);
        $order = $this->order(['coupon_code' => 'TEN', 'expected_total' => 20500]);
        $order['items'][0]['price'] = 0.01;

        $this->postJson('/api/orders', $order)->assertCreated()->assertJson(['total' => 20500, 'discount' => 2000]);
        $this->assertSame(1, Coupon::first()->usage_count);
        $this->assertSame($this->product->id, Order::first()->items->first()->product_id);

        // The single use is gone, so the customer is told instead of being charged more.
        $this->postJson('/api/orders', $order)->assertUnprocessable();
        $this->assertSame(1, Order::count());
    }

    public function test_order_is_refused_when_it_cannot_be_fulfilled(): void
    {
        $this->postJson('/api/orders', $this->order(['expected_total' => 1]))->assertUnprocessable();

        DeliveryArea::first()->update(['min_order' => 90000]);
        $this->postJson('/api/orders', $this->order())->assertUnprocessable();

        DeliveryArea::first()->update(['min_order' => 0]);
        $this->product->update(['available' => false]);
        $this->postJson('/api/orders', $this->order())->assertUnprocessable();

        $this->assertSame(0, Order::count());
    }
}
