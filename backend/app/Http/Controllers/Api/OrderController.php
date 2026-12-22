<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\DeliveryArea;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\StoreSetting;
use App\Models\User;
use App\Services\OrderPricing;
use App\Services\SmsOnlineGhService;
use Filament\Actions\Action as NotificationAction;
use Filament\Notifications\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function store(Request $request, OrderPricing $pricing): JsonResponse
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'nullable',
            'items.*.name' => 'required|string',
            'items.*.price' => 'nullable|numeric|min:0',
            'items.*.quantity' => 'required|integer|min:1|max:1000',
            'items.*.size' => 'nullable|string',
            'items.*.spice_level' => 'nullable|string',
            'items.*.variation_label' => 'nullable|string',
            'items.*.instructions' => 'nullable|string',
            'items.*.add_ons' => 'nullable|array',
            'items.*.add_ons.*.id' => 'nullable',
            'items.*.add_ons.*.name' => 'required_with:items.*.add_ons|string',
            'items.*.add_ons.*.price' => 'nullable|numeric|min:0',
            'customer' => 'required|array',
            'customer.name' => 'required|string',
            'customer.phone' => 'required|string',
            'customer.alt_phone' => 'nullable|string',
            'customer.email' => 'nullable|email',
            'customer.method' => 'required|in:delivery,pickup',
            'customer.address' => 'nullable|string',
            'customer.ghana_post_gps' => 'nullable|string',
            'customer.landmark' => 'nullable|string',
            'customer.delivery_instructions' => 'nullable|string',
            'customer.area' => 'nullable|string',
            'customer.preferred_time' => 'nullable|string',
            'payment_method' => 'required|in:'.implode(',', StoreSetting::paymentMethods()),
            // What the customer saw, in pesewas. Prices themselves are always computed here.
            'expected_total' => 'nullable|integer|min:0',
            // Only sent by shop pages loaded before the server priced orders.
            'totals.delivery_fee' => 'nullable|numeric|min:0',
            'coupon_code' => 'nullable|string',
        ]);

        $customer = $validated['customer'];
        $area = $chosenArea = $customer['area'] ?? null;
        if ($customer['method'] === 'delivery' && blank($area) && isset($validated['totals']['delivery_fee'])) {
            $area = DeliveryArea::where('is_active', true)
                ->where('fee', $this->toPesewas($validated['totals']['delivery_fee']))
                ->value('slug');
        }
        if ($customer['method'] === 'delivery' && blank($area)) {
            throw ValidationException::withMessages(['customer.area' => 'Please choose your delivery area.']);
        }

        return DB::transaction(function () use ($request, $validated, $pricing, $area, $chosenArea) {
            // Lock the coupon so two orders can't both take its last use.
            if (filled($validated['coupon_code'] ?? null)) {
                Coupon::redeemable($validated['coupon_code'])->lockForUpdate()->first();
            }

            $quote = $pricing->quote(
                $validated['items'],
                $validated['customer']['method'],
                $area,
                $validated['coupon_code'] ?? null
            );
            if ($quote['problems']) {
                throw ValidationException::withMessages(['items' => array_column($quote['problems'], 'message')]);
            }
            if (isset($validated['expected_total']) && (int) $validated['expected_total'] !== $quote['total']) {
                throw ValidationException::withMessages([
                    'total' => $quote['coupon_message'] ?? 'Prices have just changed. Please check your cart and try again.',
                ]);
            }
            if ($quote['coupon']) {
                Coupon::where('code', $quote['coupon'])->increment('usage_count');
            }

            $reference = $this->generateReference();
            $formattedPhone = SmsOnlineGhService::formatPhone($validated['customer']['phone']);

            // Associate order with user if authenticated or by phone matching
            $userId = null;
            if ($request->user()) {
                $userId = $request->user()->id;
            } else {
                $matchingUser = User::where('phone', $formattedPhone)->first();
                if ($matchingUser) {
                    $userId = $matchingUser->id;
                }
            }

            $order = Order::create([
                'user_id' => $userId,
                'reference' => $reference,
                'customer_name' => $validated['customer']['name'],
                'phone' => $formattedPhone,
                'alt_phone' => $validated['customer']['alt_phone'] ?? null,
                'email' => $validated['customer']['email'] ?? null,
                'method' => $validated['customer']['method'],
                'address' => $validated['customer']['address'] ?? null,
                'ghana_post_gps' => $validated['customer']['ghana_post_gps'] ?? null,
                'landmark' => $validated['customer']['landmark'] ?? null,
                'delivery_instructions' => $validated['customer']['delivery_instructions'] ?? null,
                // Older pages don't say which area, only its fee, so don't guess.
                'delivery_area_id' => $chosenArea ? $quote['area']?->id : null,
                'preferred_time' => $validated['customer']['preferred_time'] ?? null,
                'payment_method' => $validated['payment_method'],
                'status' => 'placed',
                'subtotal' => $quote['subtotal'],
                'add_ons_total' => $quote['add_ons_total'],
                'packaging_fee' => $quote['packaging_fee'],
                'delivery_fee' => (int) $quote['delivery_fee'],
                'discount' => $quote['discount'],
                'total' => $quote['total'],
            ]);

            foreach ($quote['items'] as $line) {
                $item = array_values($validated['items'])[$line['index']];
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $line['product_id'],
                    'name' => $line['name'],
                    'price' => $line['price'],
                    'quantity' => $line['quantity'],
                    'size' => $item['size'] ?? null,
                    'spice_level' => $item['spice_level'] ?? null,
                    'variation_label' => $item['variation_label'] ?? null,
                    'instructions' => $item['instructions'] ?? null,
                    'add_ons' => array_map(fn ($a) => ['name' => $a['name'], 'price' => $a['price']], $line['add_ons']),
                ]);
            }

            $this->notifyAdmins($order);

            return response()->json($order->load('items'), 201);
        });
    }

    public function userOrders(Request $request): JsonResponse
    {
        $user = $request->user();

        $orders = Order::with('items')
            ->where(function ($query) use ($user) {
                $query->where('user_id', $user->id)
                      ->orWhere('phone', $user->phone);
            })
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'orders' => $orders,
        ]);
    }

    private function notifyAdmins(Order $order): void
    {
        try {
            $itemsCount = collect($order->items ?? [])->count() ?: $order->items()->count();
            $total = 'GH₵ ' . number_format($order->total / 100, 2);

            Notification::make()
                ->title("New order {$order->reference}")
                ->body("{$order->customer_name} · {$itemsCount} item(s) · {$total} · " . ucfirst($order->method))
                ->icon('heroicon-o-shopping-bag')
                ->iconColor('primary')
                ->actions([
                    NotificationAction::make('view')
                        ->label('View order')
                        ->url("/admin/orders/{$order->id}")
                        ->markAsRead(),
                ])
                ->sendToDatabase(User::where('is_admin', true)->get());
        } catch (\Throwable $e) {
            Log::warning('Admin new-order notification failed', [
                'order' => $order->reference,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function show(string $reference): JsonResponse
    {
        $order = Order::with('items')->where('reference', $reference)->firstOrFail();

        // References are short and guessable, so anyone who isn't the signed-in
        // owner only gets status and items — never contact details or address.
        $viewer = auth('sanctum')->user();
        if ($viewer && $order->user_id && $viewer->id === $order->user_id) {
            return response()->json($order);
        }

        $firstName = trim(strtok((string) $order->customer_name, ' ') ?: '');
        $phone = (string) $order->phone;

        $public = $order->toArray();
        $public['customer_name'] = $firstName;
        $public['phone'] = $phone === '' ? '' : str_repeat('*', max(0, strlen($phone) - 3)).substr($phone, -3);
        foreach (['user_id', 'alt_phone', 'email', 'address', 'ghana_post_gps', 'landmark', 'delivery_instructions', 'notes'] as $field) {
            $public[$field] = null;
        }

        return response()->json($public);
    }

    private function generateReference(): string
    {
        $date = now();
        $suffix = $date->format('dm-Hi');
        $base = "EF-{$suffix}";
        $count = Order::where('reference', 'like', $base.'%')->count();
        return "{$base}-".str_pad((string) ($count + 1), 3, '0', STR_PAD_LEFT);
    }

    private function toPesewas(float|int|string $amount): int
    {
        return (int) round((float) $amount * 100);
    }
}
