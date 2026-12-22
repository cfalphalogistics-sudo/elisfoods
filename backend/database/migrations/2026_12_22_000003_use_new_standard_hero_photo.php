<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The old standard banner photo was saved as if the owner had chosen it.
 * Clear it so the new standard photo shows. Uploaded photos are left alone.
 */
return new class extends Migration
{
    public function up(): void
    {
        $home = DB::table('storefront_sections')->where('key', 'home')->first();
        $data = $home ? json_decode($home->data, true) : [];

        if (str_contains((string) ($data['hero']['image'] ?? ''), 'photo-1742936401708-dd1b132f06db')) {
            $data['hero']['image'] = null;
            DB::table('storefront_sections')->where('key', 'home')->update(['data' => json_encode($data)]);
        }
    }

    public function down(): void {}
};
