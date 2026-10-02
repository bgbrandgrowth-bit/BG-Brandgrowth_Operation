<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudioAsset extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'asset_type',
        'category',
        'path',
        'mime_type',
        'size',
        'tags',
        'crm_client_id',
        'uploaded_by',
        'used_count',
        'last_used_at',
        'is_source_script',
        'prod_attachment_id',
    ];

    protected $casts = [
        'tags' => 'array',
        'size' => 'integer',
        'used_count' => 'integer',
        'last_used_at' => 'datetime',
        'is_source_script' => 'boolean',
    ];

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function uploader()
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function prodAttachment()
    {
        return $this->belongsTo(ProdTaskAttachment::class, 'prod_attachment_id');
    }
}
