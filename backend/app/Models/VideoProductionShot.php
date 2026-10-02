<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionShot extends Model
{
    protected $table = 'video_production_shots';

    protected $fillable = [
        'scene_id',
        'video_production_id',
        'shot_number',
        'shot_type',
        'camera_angle',
        'camera_movement',
        'duration_sec',
        'description',
        'notes',
        'sort_order',
    ];

    public function scene()
    {
        return $this->belongsTo(VideoProductionScene::class, 'scene_id');
    }

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }
}
