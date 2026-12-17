<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MonthlyClientReport extends Model
{
    use HasFactory;

    protected $table = 'monthly_client_reports';

    protected $fillable = [
        'client_id',
        'year',
        'month',
        'highlights',
        'challenges',
        'solutions',
        'focus_next_month',
        'ad_spend',
        'ad_conversations',
        'ad_cpr',
        'ad_reach',
        'total_views',
        'total_interactions',
        'watch_time',
        'unique_viewers',
        'inquiries_count',
        'orders_count',
        'conversion_rate',
        'ad_campaigns',
        'meta_messaging',
        'tiktok_ads',
        'tiktok_top_posts',
        'notes',
    ];

    protected $casts = [
        'highlights' => 'array',
        'challenges' => 'array',
        'solutions' => 'array',
        'focus_next_month' => 'array',
        'ad_campaigns' => 'array',
        'meta_messaging' => 'array',
        'tiktok_ads' => 'array',
        'tiktok_top_posts' => 'array',
        'ad_spend' => 'decimal:2',
        'ad_cpr' => 'decimal:2',
    ];

    public function client()
    {
        return $this->belongsTo(CrmClient::class, 'client_id');
    }
}

