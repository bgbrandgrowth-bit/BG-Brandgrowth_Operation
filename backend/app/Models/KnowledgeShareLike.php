<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KnowledgeShareLike extends Model
{
    protected $fillable = ['knowledge_share_id', 'user_id'];

    public function knowledgeShare(): BelongsTo
    {
        return $this->belongsTo(KnowledgeShare::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
