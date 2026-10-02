<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

class ExpenseRecord extends Model
{
    protected $fillable = [
        'record_no', 'expense_category_id', 'department_id', 'client_id', 'project_id',
        'payable_id', 'title', 'description', 'amount', 'expense_date', 'payment_method',
        'vendor_name', 'reference_number', 'approval_status', 'paid_status',
        'approved_by', 'approved_at', 'receipt_attachment_path', 'notes', 'created_by',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'expense_date' => 'date',
        'approved_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $model) {
            if (empty($model->record_no)) {
                $model->record_no = 'EXP-' . strtoupper(uniqid());
            }
            if (empty($model->created_by)) {
                $model->created_by = Auth::id();
            }
        });
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'expense_category_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(CrmClient::class, 'client_id');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
