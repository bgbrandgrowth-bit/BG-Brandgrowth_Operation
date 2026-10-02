<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionLocation extends Model
{
    protected $table = 'video_production_locations';

    protected $fillable = [
        'video_production_id',
        'name',
        'address',
        'map_url',
        'shoot_date',
        'call_time',
        'notes',
    ];

    protected $casts = [
        'shoot_date' => 'date',
    ];

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }
}
