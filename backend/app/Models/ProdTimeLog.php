<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdTimeLog extends Model
{
    use HasFactory;

    protected $table = 'prod_time_logs';

    protected $fillable = [
        'prod_task_id',
        'user_id',
        'minutes',
        'note',
        'logged_at',
    ];

    protected $casts = [
        'logged_at' => 'date:Y-m-d',
        'minutes'   => 'integer',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function task()
    {
        return $this->belongsTo(ProdTask::class, 'prod_task_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id')
                    ->select('id', 'name', 'avatar');
    }
}
