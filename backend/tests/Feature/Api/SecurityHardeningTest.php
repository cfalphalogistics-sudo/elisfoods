<?php

namespace Tests\Feature\Api;

use App\Models\Order;
use App\Models\Otp;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_admins_can_access_the_admin_panel(): void
    {
        $panel = Filament::getDefaultPanel();

        $customer = User::factory()->create();
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true])->save();

        $this->assertFalse($customer->canAccessPanel($panel));
        $this->assertTrue($admin->fresh()->canAccessPanel($panel));
    }

    public function test_seeded_admin_does_not_use_default_password(): void
    {
        $this->seed();

        $admin = User::where('email', 'admin@elisfood.com')->firstOrFail();
        $this->assertTrue($admin->is_admin);
        $this->assertFalse(password_verify('password', $admin->password));
    }

    public function test_otp_codes_are_burned_after_five_wrong_guesses(): void
    {
        Otp::create([
            'phone' => '233249875848',
            'otp' => '123456',
            'expires_at' => now()->addMinutes(10),
            'verified' => false,
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/verify-otp', ['phone' => '0249875848', 'otp' => '00000'.$i])
                ->assertStatus(422);
        }

        // Even the correct code is now refused.
        $this->postJson('/api/auth/verify-otp', ['phone' => '0249875848', 'otp' => '123456'])
            ->assertStatus(429);
        $this->assertFalse(Otp::where('otp', '123456')->where('verified', false)->exists());
    }

    private function makeOrder(?int $userId = null): Order
    {
        return Order::create([
            'user_id' => $userId,
            'reference' => 'EF-0912-1200-001',
            'customer_name' => 'John Doe',
            'phone' => '233249875848',
            'email' => 'john@example.com',
            'method' => 'delivery',
            'address' => 'Community 18, Lashibi',
            'landmark' => 'Shell filling station',
            'payment_method' => 'whatsapp',
            'status' => 'placed',
            'subtotal' => 1000, 'add_ons_total' => 0, 'packaging_fee' => 0,
            'delivery_fee' => 0, 'discount' => 0, 'total' => 1000,
        ]);
    }

    public function test_public_order_lookup_hides_personal_details(): void
    {
        $this->makeOrder();

        $this->getJson('/api/orders/EF-0912-1200-001')
            ->assertOk()
            ->assertJsonPath('status', 'placed')
            ->assertJsonPath('customer_name', 'John')
            ->assertJsonPath('phone', '*********848')
            ->assertJsonPath('address', null)
            ->assertJsonPath('email', null)
            ->assertJsonPath('landmark', null);
    }

    public function test_owner_sees_full_order(): void
    {
        $user = User::factory()->create();
        $this->makeOrder($user->id);
        Sanctum::actingAs($user);

        $this->getJson('/api/orders/EF-0912-1200-001')
            ->assertOk()
            ->assertJsonPath('address', 'Community 18, Lashibi')
            ->assertJsonPath('phone', '233249875848');
    }
}
