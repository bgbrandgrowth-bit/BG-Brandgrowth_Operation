<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Request;

class ClientConfirmation extends Model
{
    protected $fillable = [
        'crm_client_id', 'user_id', 'action',
        'model_type', 'model_id', 'model_label',
        'client_note', 'snapshot', 'ip_address',
        'user_agent', 'confirmed_at',
    ];

    protected $casts = [
        'snapshot'     => 'array',
        'confirmed_at' => 'datetime',
    ];

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Write a client-side confirmation record (legal proof of client action).
     *
     * @param CrmClient $client   The CRM client doing the action
     * @param string    $action   approved|revision_requested|project_created
     * @param Model     $model    The record being acted on
     * @param array     $snapshot Full record state at time of action
     * @param string|null $note   Optional client note / reason
     */
    public static function record(
        CrmClient $client,
        string    $action,
        Model     $model,
        array     $snapshot = [],
        ?string   $note = null
    ): void {
        try {
            static::create([
                'crm_client_id' => $client->id,
                'user_id'       => $client->user_id,
                'action'        => $action,
                'model_type'    => class_basename($model),
                'model_id'      => $model->getKey(),
                'model_label'   => $model->name ?? $model->title ?? '#' . $model->getKey(),
                'client_note'   => $note,
                'snapshot'      => $snapshot ?: null,
                'ip_address'    => Request::ip(),
                'user_agent'    => Request::userAgent(),
                'confirmed_at'  => now(),
            ]);
        } catch (\Throwable $e) {
            \Log::warning('ClientConfirmation::record failed: ' . $e->getMessage());
        }
    }
}
