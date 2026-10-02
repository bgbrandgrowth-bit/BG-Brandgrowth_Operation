<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceClient extends Model
{
    protected $fillable = [
        'service_id',
        'client_name',
        'client_email',
    ];

    public function service()
    {
        return $this->belongsTo(Service::class);
    }
}
