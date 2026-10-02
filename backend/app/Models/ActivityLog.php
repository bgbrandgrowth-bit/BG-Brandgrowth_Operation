<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

class ActivityLog extends Model
{
    protected $fillable = [
        'user_id', 'user_name', 'user_role',
        'action', 'model_type', 'model_id', 'model_label',
        'before', 'after', 'source', 'ip_address',
    ];

    protected $casts = [
        'before' => 'array',
        'after'  => 'array',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Central log writer — never crashes the parent request.
     *
     * @param string $action   created|updated|deleted|restored|permanently_deleted|approved|rejected
     * @param Model  $model    The Eloquent model instance being acted on
     * @param array  $before   State BEFORE the change
     * @param array  $after    State AFTER the change
     * @param string $source   staff_dashboard|client_portal|system
     */
    public static function record(
        string $action,
        Model  $model,
        array  $before = [],
        array  $after  = [],
        string $source = 'staff_dashboard'
    ): void {
        try {
            $user = Auth::user();

            static::create([
                'user_id'     => $user?->id,
                'user_name'   => $user?->name,
                'user_role'   => $user?->roles()->first()?->name ?? 'client',
                'action'      => $action,
                'model_type'  => class_basename($model),
                'model_id'    => $model->getKey(),
                'model_label' => $model->name
                              ?? $model->title
                              ?? $model->invoice_number
                              ?? $model->company_name
                              ?? ('#' . $model->getKey()),
                'before'      => $before ?: null,
                'after'       => $after  ?: null,
                'source'      => $source,
                'ip_address'  => Request::ip(),
            ]);
        } catch (\Throwable $e) {
            // Never let audit logging crash the main request
            \Log::warning('ActivityLog::record failed: ' . $e->getMessage());
        }
    }
}
