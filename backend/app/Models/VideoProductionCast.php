<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionCast extends Model
{
    protected $table = 'video_production_cast';

    protected $fillable = [
        'video_production_id',
        'name',
        'character_name',
        'role',
        'is_external',
        'user_id',
        'email',
        'phone',
        'call_time',
        'scene_ids',
        'costume_notes',
        'notes',
    ];

    protected $casts = [
        'scene_ids'   => 'array',
        'is_external' => 'boolean',
    ];

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
