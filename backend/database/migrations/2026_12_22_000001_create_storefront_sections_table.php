<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('storefront_sections', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->longText('data');
            $table->timestamps();
        });

        // Carry over what the owner already set in Admin → Promotions.
        $promotions = DB::table('promotions')->get()->keyBy('slot');
        $home = [];

        if ($hero = $promotions->get('homepage_hero')) {
            $home['hero'] = ['image' => $hero->is_active ? $hero->image : null];
        }
        if ($freezer = $promotions->get('homepage_freezer')) {
            $home['freezer'] = ['show' => (bool) $freezer->is_active] + collect((array) $freezer)
                ->only(['eyebrow', 'headline', 'body', 'image', 'primary_label', 'primary_url', 'secondary_label', 'secondary_url'])
                ->all();
        }
        if ($home) {
            $this->insert('home', $home);
        }
        if ($promo = $promotions->get('menu_sidebar')) {
            $this->insert('menu', ['promo' => [
                'show' => (bool) $promo->is_active,
                'eyebrow' => $promo->eyebrow,
                'headline' => $promo->headline,
                'button_label' => $promo->primary_label,
                'button_url' => $promo->primary_url,
            ]]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('storefront_sections');
    }

    private function insert(string $key, array $data): void
    {
        DB::table('storefront_sections')->insert([
            'key' => $key,
            'data' => json_encode($data),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
};
