<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoScriptKnowledge extends Model
{
    protected $table = 'video_script_knowledge';

    protected $fillable = [
        'user_id',
        'title',
        'language',
        'description',
        'tags',
        'payload',
    ];

    protected $casts = [
        'tags'    => 'array',
        'payload' => 'array',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
