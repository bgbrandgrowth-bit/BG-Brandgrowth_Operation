<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class TaskGroupTemplate extends Model
{
    use HasFactory;

    protected $table = 'task_group_templates';

    protected $fillable = [
        'deliverable_template_id',
        'name',
        'responsible_role',
        'order_index',
    ];

    protected $casts = [
        'order_index' => 'integer',
    ];

    public function template()
    {
        return $this->belongsTo(DeliverableTemplate::class, 'deliverable_template_id');
    }

    public function tasks()
    {
        return $this->hasMany(TplTaskItem::class, 'task_group_template_id')
                    ->whereNull('parent_tpl_task_id')
                    ->orderBy('order_index');
    }

    public function allTasks()
    {
        return $this->hasMany(TplTaskItem::class, 'task_group_template_id')
                    ->orderBy('order_index');
    }
}
