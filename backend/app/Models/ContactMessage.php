<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ContactMessage extends Model
{
    protected $fillable = ['name', 'contact', 'message', 'handled_at'];

    protected $casts = ['handled_at' => 'datetime'];
}
