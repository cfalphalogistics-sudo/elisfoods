<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Adds the "homepage_hero" promotion so the homepage hero photo can be
 * changed from Admin → Promotions. Existing databases don't re-run the seeder.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::table('promotions')->where('slot', 'homepage_hero')->exists()) {
            return;
        }

        DB::table('promotions')->insert([
            'slot' => 'homepage_hero',
            'headline' => 'Homepage hero image',
            'image' => 'https://images.unsplash.com/photo-1742936401708-dd1b132f06db?auto=format&fit=crop&w=1600&q=80',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('promotions')->where('slot', 'homepage_hero')->delete();
    }
};
