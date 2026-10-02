<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudioPostMetricDaily extends Model
{
    protected $table = 'studio_post_metrics_daily';

    protected $fillable = [
        'studio_content_item_id',
        'metric_date',
        'impressions',
        'reach',
        'views',
        'likes',
        'comments',
        'shares',
        'clicks',
        'engagement_rate',
    ];

    protected $casts = [
        'metric_date' => 'date',
        'impressions' => 'integer',
        'reach' => 'integer',
        'views' => 'integer',
        'likes' => 'integer',
        'comments' => 'integer',
        'shares' => 'integer',
        'clicks' => 'integer',
        'engagement_rate' => 'decimal:2',
    ];

    public function contentItem()
    {
        return $this->belongsTo(StudioContentItem::class, 'studio_content_item_id');
    }
}
