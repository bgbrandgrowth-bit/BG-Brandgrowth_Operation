<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class TrainingConsultingSession extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'service',
        'session_type',
        'status',
        'crm_client_id',
        'client_name',
        'consultant_id',
        'scheduled_at',
        'duration_minutes',
        'rate',
        'currency',
        'location',
        'meeting_link',
        'notes',
        'outcomes',
        'follow_up_actions',
        'satisfaction_rating',
        'created_by',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'duration_minutes' => 'integer',
        'rate' => 'decimal:2',
        'satisfaction_rating' => 'decimal:2',
    ];

    public function consultant()
    {
        return $this->belongsTo(User::class, 'consultant_id');
    }

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}