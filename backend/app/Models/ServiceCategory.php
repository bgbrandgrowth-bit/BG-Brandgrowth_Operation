<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ServiceCategory extends Model
{
    protected $fillable = [
        'name', 'slug', 'description', 'colour', 'icon',
        'is_active', 'sort_order', 'delivery_days',
    ];

    protected $casts = [
        'is_active'     => 'boolean',
        'sort_order'    => 'integer',
        'delivery_days' => 'integer',
    ];

    // Auto-generate slug from name before saving
    protected static function booted(): void
    {
        static::creating(function (ServiceCategory $cat) {
            if (empty($cat->slug)) {
                $cat->slug = Str::slug($cat->name);
            }
        });
    }

    public function requestFields()
    {
        return $this->hasMany(ServiceRequestField::class, 'category', 'name');
    }

    public function services()
    {
        return $this->hasMany(Service::class, 'category', 'name');
    }
}
