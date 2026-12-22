<?php

namespace App\Services;

use App\Models\AddOn;
use App\Models\Coupon;
use App\Models\DeliveryArea;
use App\Models\Product;
use App\Models\StoreSetting;

/**
 * The single source of truth for what an order costs. The cart asks for a
 * quote and order creation recomputes it, so prices sent by the browser are
 * never trusted. All amounts are in pesewas.
 */
class OrderPricing
{
    /**
     * @param  array<int, array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    public function quote(array $items, string $method, ?string $areaSlug = null, ?string $couponCode = null): array
    {
        $problems = [];
        $lines = [];

        foreach (array_values($items) as $index => $item) {
            $line = $this->priceItem($item);
            if (is_string($line)) {
                $problems[] = ['type' => 'item', 'index' => $index, 'message' => $line];

                continue;
            }
            $lines[] = ['index' => $index] + $line;
        }

        $subtotal = array_sum(array_map(fn ($l) => $l['price'] * $l['quantity'], $lines));
        $addOnsTotal = array_sum(array_map(
            fn ($l) => array_sum(array_column($l['add_ons'], 'price')) * $l['quantity'],
            $lines
        ));
        $goods = $subtotal + $addOnsTotal;
        $packagingFee = (int) StoreSetting::get('packaging_fee', 0) * array_sum(array_column($lines, 'quantity'));

        $area = null;
        $deliveryFee = 0;
        $freeDeliveryMin = (int) StoreSetting::get('free_delivery_min', 0);
        if ($method === 'delivery' && filled($areaSlug)) {
            $area = DeliveryArea::where('slug', $areaSlug)->where('is_active', true)->first();
            if (! $area) {
                $problems[] = ['type' => 'area', 'message' => 'We no longer deliver to that area. Please choose another one.'];
            } else {
                $deliveryFee = $freeDeliveryMin > 0 && $goods >= $freeDeliveryMin ? 0 : $area->fee;
                if ($goods < $area->min_order) {
                    $problems[] = [
                        'type' => 'min_order',
                        'message' => "The minimum order for {$area->name} is {$this->money($area->min_order)}.",
                    ];
                }
            }
        }

        [$coupon, $discount, $couponMessage] = $this->applyCoupon($couponCode, $goods, $deliveryFee, $method);

        return [
            'items' => $lines,
            'subtotal' => $subtotal,
            'add_ons_total' => $addOnsTotal,
            'packaging_fee' => $packagingFee,
            // null = delivery chosen but no area yet, so the fee is not known.
            'delivery_fee' => $method === 'delivery' && ! $area ? null : $deliveryFee,
            'discount' => $discount,
            'total' => max(0, $goods + $packagingFee + $deliveryFee - $discount),
            'free_delivery_min' => $freeDeliveryMin,
            'coupon' => $coupon?->code,
            'coupon_message' => $couponMessage,
            'problems' => $problems,
            'area' => $area,
        ];
    }

    /** @return array<string, mixed>|string the priced line, or why it can't be bought */
    private function priceItem(array $item): array|string
    {
        $name = trim((string) ($item['name'] ?? ''));
        $query = Product::with('variations');
        $product = is_numeric($item['product_id'] ?? null)
            ? $query->find((int) $item['product_id'])
            : $query->where('name', $name)->first();

        if (! $product || ! $product->available) {
            return ($name ?: 'An item').' is no longer available. Please remove it to continue.';
        }

        $price = $product->price;

        if (filled($item['size'] ?? null)) {
            $size = collect($product->options['sizes'] ?? [])->firstWhere('label', $item['size']);
            if (! $size) {
                return "The {$item['size']} size of {$product->name} is no longer available.";
            }
            $price += (int) ($size['price'] ?? 0);
        }

        if (filled($item['variation_label'] ?? null)) {
            $variation = $product->variations->firstWhere('label', $item['variation_label']);
            if (! $variation) {
                return "{$item['variation_label']} of {$product->name} is no longer available.";
            }
            // A pack's price replaces the product price; 0 means "same price".
            $price = $variation->price ?: $product->price;
        }

        $addOns = [];
        foreach ($item['add_ons'] ?? [] as $chosen) {
            $query = AddOn::where('is_active', true);
            $addOn = is_numeric($chosen['id'] ?? null)
                ? $query->find((int) $chosen['id'])
                : $query->where('name', $chosen['name'] ?? '')->first();
            if (! $addOn) {
                return ($chosen['name'] ?? 'An add-on')." is no longer available with {$product->name}.";
            }
            $addOns[] = ['id' => $addOn->id, 'name' => $addOn->name, 'price' => $addOn->price];
        }

        return [
            'product_id' => $product->id,
            'name' => $product->name,
            'price' => $price,
            'quantity' => max(1, (int) ($item['quantity'] ?? 1)),
            'add_ons' => $addOns,
        ];
    }

    /** @return array{0: ?Coupon, 1: int, 2: ?string} */
    private function applyCoupon(?string $code, int $goods, int $deliveryFee, string $method): array
    {
        if (blank($code)) {
            return [null, 0, null];
        }

        $coupon = Coupon::redeemable($code)->first();
        if (! $coupon) {
            return [null, 0, 'That code is not valid or has expired.'];
        }
        if ($goods < $coupon->min_order) {
            return [null, 0, "{$coupon->code} needs an order of at least {$this->money($coupon->min_order)}."];
        }
        if ($coupon->type === 'free_delivery' && $method !== 'delivery') {
            return [null, 0, "{$coupon->code} is for delivery orders only."];
        }

        $discount = match ($coupon->type) {
            'percent' => (int) round($goods * min(100, $coupon->value) / 100),
            'fixed' => min($goods, $coupon->value),
            'free_delivery' => $deliveryFee,
            default => 0,
        };

        return [$coupon, $discount, null];
    }

    private function money(int $pesewas): string
    {
        return 'GH₵ '.number_format($pesewas / 100, 2);
    }
}
