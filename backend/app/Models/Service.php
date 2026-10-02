<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Service extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'category',
        'description',
        'pricing_type',
        'pricing_amount',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'pricing_amount' => 'decimal:2',
    ];

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($service) {
            if (empty($service->slug)) {
                $service->slug = Str::slug($service->name);
            }
        });
    }

    public function deliverables()
    {
        return $this->hasMany(ServiceDeliverable::class)->orderBy('sort_order');
    }

    public function clients()
    {
        return $this->hasMany(ServiceClient::class);
    }

    public function packages()
    {
        return $this->belongsToMany(ServicePackage::class, 'service_package_service')
            ->withTimestamps();
    }

    public function crmContracts()
    {
        return $this->hasMany(\App\Models\CrmContract::class, 'service_id');
    }

    public function crmInvoices()
    {
        return $this->hasMany(\App\Models\CrmInvoice::class, 'service_id');
    }
}
