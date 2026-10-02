<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;

class DeliverableTemplate extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'deliverable_templates';

    protected $fillable = [
        'name',
        'category',
        'description',
        'is_active',
        'delivery_days',
    ];

    protected $casts = [
        'is_active'     => 'boolean',
        'delivery_days' => 'integer',
        'deleted_at'    => 'datetime',
    ];

    public function groups()
    {
        return $this->hasMany(TaskGroupTemplate::class)->orderBy('order_index');
    }
}
