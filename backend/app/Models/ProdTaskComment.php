<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdTaskComment extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_task_comments';

    protected $fillable = [
        'prod_task_id',
        'user_id',
        'body',
        'parent_id',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function task()
    {
        return $this->belongsTo(ProdTask::class, 'prod_task_id');
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'user_id')
                    ->select('id', 'name', 'avatar');
    }

    public function parent()
    {
        return $this->belongsTo(ProdTaskComment::class, 'parent_id');
    }

    public function replies()
    {
        return $this->hasMany(ProdTaskComment::class, 'parent_id')->with('author')->orderBy('created_at');
    }
}
