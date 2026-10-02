<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CrmClient extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'company_name',
        'contact_name',
        'email',
        'phone',
        'source',
        'service_type',
        'service_id',
        'package_id',
        'type',
        'lead_id',
        'website',
        'industry',
        'country',
        'notes',
        'portal_token',
        'portal_token_expires_at',
        'telegram_chat_id',
        'telegram_group_id',
        'telegram_notify_requests',
        'telegram_notify_deliverables',
        'request_message_template',
        'delivery_message_template',
        'user_id',
    ];

    protected $casts = [
        'type'                        => 'string',
        'portal_token_expires_at'     => 'datetime',
        'telegram_notify_requests'    => 'boolean',
        'telegram_notify_deliverables'=> 'boolean',
    ];

    protected $hidden = ['portal_token'];

    // ─── Relationships ───────────────────────────────────────────────

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function leads()
    {
        return $this->hasMany(CrmLead::class, 'crm_client_id');
    }

    public function lead()
    {
        return $this->belongsTo(CrmLead::class, 'lead_id');
    }

    public function contracts()
    {
        return $this->hasMany(CrmContract::class);
    }

    public function invoices()
    {
        return $this->hasMany(CrmInvoice::class);
    }
}
