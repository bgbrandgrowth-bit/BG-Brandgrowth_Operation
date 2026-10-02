<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdMilestone extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_milestones';

    protected $fillable = [
        'crm_contract_id',
        'title',
        'due_date',
        'status',
        'description',
        'sort_order',
    ];

    protected $casts = [
        'due_date'   => 'date:Y-m-d',
        'sort_order' => 'integer',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }
}
