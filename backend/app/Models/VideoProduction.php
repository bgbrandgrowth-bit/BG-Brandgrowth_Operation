<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class VideoProduction extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'status',
        'video_type',
        'prod_deliverable_id',
        'prod_request_id',
        'crm_client_id',
        'crm_contract_id',
        'director',
        'format',
        'duration_min',
        'shoot_date',
        'wrap_date',
        'brief',
        'internal_notes',
        'materials',
        'callsheet_token',
        'created_by',
    ];

    protected $casts = [
        'materials'  => 'array',
        'shoot_date' => 'date',
        'wrap_date'  => 'date',
    ];

    protected static function boot(): void
    {
        parent::boot();

        static::creating(function (self $model) {
            if (!$model->callsheet_token) {
                $model->callsheet_token = Str::random(48);
            }
        });
    }

    // ─── Relationships ────────────────────────────────────────────────────────

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function request()
    {
        return $this->belongsTo(ProdRequestInbox::class, 'prod_request_id');
    }

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scenes()
    {
        return $this->hasMany(VideoProductionScene::class)->orderBy('sort_order')->orderBy('scene_number');
    }

    public function cast()
    {
        return $this->hasMany(VideoProductionCast::class);
    }

    public function props()
    {
        return $this->hasMany(VideoProductionProp::class);
    }

    public function locations()
    {
        return $this->hasMany(VideoProductionLocation::class)->orderBy('shoot_date');
    }

    public function checklist()
    {
        return $this->hasMany(VideoProductionChecklist::class)->orderBy('phase')->orderBy('sort_order');
    }

    public function shots()
    {
        return $this->hasMany(VideoProductionShot::class)->orderBy('sort_order');
    }
}
