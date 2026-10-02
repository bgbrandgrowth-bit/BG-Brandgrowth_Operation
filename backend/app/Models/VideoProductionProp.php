<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionProp extends Model
{
    protected $table = 'video_production_props';

    protected $fillable = [
        'video_production_id',
        'scene_id',
        'name',
        'quantity',
        'responsible_person',
        'is_acquired',
        'notes',
    ];

    protected $casts = [
        'is_acquired' => 'boolean',
    ];

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }

    public function scene()
    {
        return $this->belongsTo(VideoProductionScene::class, 'scene_id');
    }
}
