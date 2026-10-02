<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

class PayableRecord extends Model
{
    protected $fillable = [
        'record_no', 'payee_name', 'payable_type', 'department_id', 'client_id',
        'project_id', 'reference_type', 'reference_id', 'amount', 'paid_amount',
        'remaining_amount', 'due_date', 'status', 'notes', 'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'paid_amount' => 'decimal:2',
        'remaining_amount' => 'decimal:2',
        'due_date' => 'date',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $model) {
            if (empty($model->record_no)) {
                $model->record_no = 'PAY-' . strtoupper(uniqid());
            }
            if (empty($model->created_by)) {
                $model->created_by = Auth::id();
            }
            $model->remaining_amount = $model->amount - $model->paid_amount;
        });

        static::updating(function (self $model) {
            $model->remaining_amount = $model->amount - $model->paid_amount;
            if (
                $model->due_date &&
                $model->due_date->isPast() &&
                $model->remaining_amount > 0 &&
                !in_array($model->status, ['paid', 'cancelled'])
            ) {
                $model->status = 'overdue';
            }
        });
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(CrmClient::class, 'client_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
