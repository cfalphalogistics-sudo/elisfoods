<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StorefrontSection;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class StorefrontController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $content = StorefrontSection::content();

        array_walk_recursive($content, function (&$value, $key) {
            // Uploaded photos are stored as disk paths; the shop lives on another domain.
            if (in_array($key, ['image', 'logo'], true) && filled($value) && ! Str::startsWith($value, ['http', '/'])) {
                $value = asset('storage/'.$value);
            }
        });

        foreach ($content['pages']['items'] as &$page) {
            $page['body'] = Str::sanitizeHtml($page['body'] ?? '');
        }

        return response()->json($content);
    }
}
