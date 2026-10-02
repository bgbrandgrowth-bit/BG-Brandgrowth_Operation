<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttendanceRecord extends Model
{
    protected $fillable = [
        'user_id',
        'date',
        'check_in_at',
        'check_out_at',
        'status',
        'hours',
        'late_minutes',
        'overtime_minutes',
        'remark',
    ];

    protected $casts = [
        'date'             => 'date',
        'check_in_at'      => 'datetime',
        'check_out_at'     => 'datetime',
        'hours'            => 'decimal:2',
        'late_minutes'     => 'integer',
        'overtime_minutes' => 'integer',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
