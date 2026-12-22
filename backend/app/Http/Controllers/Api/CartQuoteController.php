<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OrderPricing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

class CartQuoteController extends Controller
{
    public function __invoke(Request $request, OrderPricing $pricing): JsonResponse
    {
        $data = $request->validate([
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'nullable',
            'items.*.name' => 'required|string|max:255',
            'items.*.quantity' => 'required|integer|min:1|max:1000',
            'items.*.size' => 'nullable|string',
            'items.*.variation_label' => 'nullable|string',
            'items.*.add_ons' => 'nullable|array|max:50',
            'items.*.add_ons.*.id' => 'nullable',
            'items.*.add_ons.*.name' => 'required|string',
            'method' => 'required|in:delivery,pickup',
            'area' => 'nullable|string',
            'coupon_code' => 'nullable|string|max:100',
        ]);

        $quote = $pricing->quote($data['items'], $data['method'], $data['area'] ?? null, $data['coupon_code'] ?? null);

        return response()->json(Arr::except($quote, ['area']));
    }
}
