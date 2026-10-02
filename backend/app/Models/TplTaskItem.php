<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

/**
 * Template task item — used inside deliverable templates.
 * Named TplTaskItem to avoid collision with the existing TaskTemplate model
 * which handles daily to-do task templates.
 */
class TplTaskItem extends Model
{
    use HasFactory;

    protected $table = 'tpl_task_items';

    protected $fillable = [
        'task_group_template_id',
        'parent_tpl_task_id',
        'title',
        'responsible_role',
        'estimated_hours',
        'order_index',
    ];

    protected $casts = [
        'estimated_hours' => 'integer',
        'order_index'     => 'integer',
    ];

    public function group()
    {
        return $this->belongsTo(TaskGroupTemplate::class, 'task_group_template_id');
    }

    public function parent()
    {
        return $this->belongsTo(TplTaskItem::class, 'parent_tpl_task_id');
    }

    public function subtasks()
    {
        return $this->hasMany(TplTaskItem::class, 'parent_tpl_task_id')
                    ->orderBy('order_index');
    }
}
