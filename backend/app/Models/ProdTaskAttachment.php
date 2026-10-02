<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdTaskAttachment extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_task_attachments';

    protected $fillable = [
        'user_id',
        'prod_deliverable_id',
        'prod_task_id',
        'filename',
        'path',
        'mime_type',
        'size',
        'is_client_note',
        'content',
    ];

    protected $casts = [
        'size'          => 'integer',
        'is_client_note'=> 'boolean',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function uploader()
    {
        return $this->belongsTo(User::class, 'user_id')
                    ->select('id', 'name', 'avatar');
    }

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function task()
    {
        return $this->belongsTo(ProdTask::class, 'prod_task_id');
    }
}
