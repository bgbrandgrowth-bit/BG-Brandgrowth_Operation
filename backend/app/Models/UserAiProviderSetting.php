<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserAiProviderSetting extends Model
{
    protected $fillable = [
        'user_id',
        'provider',
        'model',
        'api_key',
        'fallback_provider',
        'fallback_model',
        'is_active',
    ];

    protected $casts = [
        'api_key'   => 'encrypted',
        'is_active' => 'boolean',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
