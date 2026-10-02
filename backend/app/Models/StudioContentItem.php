<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudioContentItem extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'caption',
        'content_type',
        'platform',
        'status',
        'crm_client_id',
        'prod_deliverable_id',
        'assigned_to',
        'created_by',
        'scheduled_at',
        'published_at',
        'external_post_id',
        'external_url',
        'error_message',
        'payload',
    ];

    protected $casts = [
        'payload' => 'array',
        'scheduled_at' => 'datetime',
        'published_at' => 'datetime',
    ];

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function metrics()
    {
        return $this->hasMany(StudioPostMetricDaily::class, 'studio_content_item_id');
    }
}
