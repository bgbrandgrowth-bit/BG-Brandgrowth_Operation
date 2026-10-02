<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

class IncomeRecord extends Model
{
    protected $fillable = [
        'record_no', 'client_id', 'project_id', 'crm_deal_id', 'department_id',
        'income_type', 'service_name', 'invoice_number', 'reference_number',
        'description', 'amount', 'received_amount', 'remaining_amount',
        'invoice_date', 'due_date', 'payment_date', 'payment_status',
        'payment_method', 'approved_by', 'notes', 'attachment_path', 'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'received_amount' => 'decimal:2',
        'remaining_amount' => 'decimal:2',
        'invoice_date' => 'date',
        'due_date' => 'date',
        'payment_date' => 'date',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $model) {
            if (empty($model->record_no)) {
                $model->record_no = 'INC-' . strtoupper(uniqid());
            }
            if (empty($model->created_by)) {
                $model->created_by = Auth::id();
            }
            $model->remaining_amount = $model->amount - $model->received_amount;
        });

        static::updating(function (self $model) {
            $model->remaining_amount = $model->amount - $model->received_amount;
            // Auto-detect overdue
            if (
                $model->due_date &&
                $model->due_date->isPast() &&
                $model->remaining_amount > 0 &&
                !in_array($model->payment_status, ['paid', 'cancelled'])
            ) {
                $model->payment_status = 'overdue';
            }
        });
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(CrmClient::class, 'client_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
