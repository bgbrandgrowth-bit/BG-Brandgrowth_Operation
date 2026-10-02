<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionScene extends Model
{
    protected $table = 'video_production_scenes';

    protected $fillable = [
        'video_production_id',
        'scene_number',
        'name',
        'description',
        'script_text',
        'location_name',
        'time_of_day',
        'interior_exterior',
        'duration_min',
        'sort_order',
    ];

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }

    public function shots()
    {
        return $this->hasMany(VideoProductionShot::class, 'scene_id')->orderBy('sort_order')->orderBy('shot_number');
    }

    public function props()
    {
        return $this->hasMany(VideoProductionProp::class, 'scene_id');
    }
}
