<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ServicePackage extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'description',
        'price',
        'duration',
        'discount',
        'is_popular',
        'is_active',
        'quota_config',
        'monthly_credits',
        'topup_rate',
        'credit_rollover',
        'suggested_items',
    ];

    protected $casts = [
        'is_popular'     => 'boolean',
        'is_active'      => 'boolean',
        'price'          => 'decimal:2',
        'quota_config'   => 'array',
        'monthly_credits'=> 'integer',
        'topup_rate'     => 'decimal:2',
        'credit_rollover'=> 'boolean',
        'suggested_items'=> 'array',
    ];

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($package) {
            if (empty($package->slug)) {
                $package->slug = Str::slug($package->name);
            }
        });
    }

    public function services()
    {
        return $this->belongsToMany(Service::class, 'service_package_service')
            ->withPivot('qty')
            ->withTimestamps();
    }
}
