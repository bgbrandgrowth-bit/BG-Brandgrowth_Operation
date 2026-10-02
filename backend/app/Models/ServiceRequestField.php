<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceRequestField extends Model
{
    protected $fillable = [
        'category',
        'service_id',
        'field_key',
        'label',
        'field_type',
        'options',
        'placeholder',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'options'    => 'array',
        'is_active'  => 'boolean',
        'sort_order' => 'integer',
        'service_id' => 'integer',
    ];

    public function service()
    {
        return $this->belongsTo(\App\Models\Service::class);
    }

    // ── Default fields per category (used for seeding) ──────────────────────
    public static function defaultFields(): array
    {
        return [
            'Content Creation' => [
                ['field_key' => 'platform',        'label' => 'Platform(s)',         'field_type' => 'multiselect', 'options' => ['Instagram','TikTok','Facebook','LinkedIn','YouTube','Twitter/X','Website/Blog','Email'],                                                   'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'content_type',    'label' => 'Content Type',        'field_type' => 'select',      'options' => ['Post Caption','Blog Article','Script','Newsletter','Ad Copy','Product Description','Other'],                                           'placeholder' => null,                                    'sort_order' => 1],
                ['field_key' => 'pieces',          'label' => 'Number of Pieces',    'field_type' => 'number',      'options' => null,                                                                                                                                    'placeholder' => 'e.g. 3',                                'sort_order' => 2],
                ['field_key' => 'tone',            'label' => 'Tone / Voice',        'field_type' => 'select',      'options' => ['Professional','Casual','Fun & Playful','Inspirational','Educational'],                                                                  'placeholder' => null,                                    'sort_order' => 3],
                ['field_key' => 'target_audience', 'label' => 'Target Audience',     'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Women 25–34 interested in fitness','sort_order' => 4],
                ['field_key' => 'reference_url',   'label' => 'Brief / Reference Link','field_type' => 'text',      'options' => null,                                                                                                                                    'placeholder' => 'Dropbox, Google Drive, Notion…',        'sort_order' => 5],
            ],
            'Design' => [
                ['field_key' => 'design_type',    'label' => 'Design Type',         'field_type' => 'select',      'options' => ['Logo','Business Card','Poster / Flyer','Social Media Banner','Digital Banner','Print Banner','Brand Kit','Social Media Template','Other'], 'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'target_audience', 'label' => 'Target Audience',     'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Young professionals 18-35',        'sort_order' => 1],
                ['field_key' => 'dimensions',     'label' => 'Size / Dimensions',   'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. A4, 1080×1080px, 16:9',           'sort_order' => 2],
                ['field_key' => 'brand_colors',   'label' => 'Brand Colours',       'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. #1D4ED8, Navy + Gold',             'sort_order' => 3],
                ['field_key' => 'file_format',    'label' => 'File Format(s)',       'field_type' => 'multiselect', 'options' => ['PNG','JPG','PDF','AI / Vector','PSD','SVG'],                                                                                           'placeholder' => null,                                    'sort_order' => 4],
                ['field_key' => 'reference_url',  'label' => 'Reference Link',       'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'Pinterest, Behance, or any reference URL','sort_order' => 5],
            ],
            'Digital Marketing' => [
                ['field_key' => 'platform',       'label' => 'Platform(s)',          'field_type' => 'multiselect', 'options' => ['Facebook','Instagram','TikTok','Google','LinkedIn','Snapchat'],                                                                        'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'objective',      'label' => 'Campaign Objective',   'field_type' => 'select',      'options' => ['Brand Awareness','Traffic','Lead Generation','Conversions','Engagement','App Installs'],                                               'placeholder' => null,                                    'sort_order' => 1],
                ['field_key' => 'monthly_budget', 'label' => 'Est. Monthly Budget',  'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. AED 3,000 / month',                'sort_order' => 2],
                ['field_key' => 'target_audience','label' => 'Target Audience',      'field_type' => 'textarea',    'options' => null,                                                                                                                                    'placeholder' => 'Age, interests, location, demographics…','sort_order' => 3],
                ['field_key' => 'landing_page',   'label' => 'Landing Page URL',     'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'https://…',                             'sort_order' => 4],
            ],
            'Performance Marketing' => [
                ['field_key' => 'platform',       'label' => 'Platform(s)',          'field_type' => 'multiselect', 'options' => ['Facebook / Meta','Google Ads','TikTok Ads','Snapchat Ads','LinkedIn Ads'],                                                             'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'campaign_type',  'label' => 'Campaign Type',        'field_type' => 'select',      'options' => ['Lead Generation','Traffic','Sales / Conversions','Retargeting','App Installs'], 'placeholder' => null, 'sort_order' => 1],
                ['field_key' => 'target_audience','label' => 'Target Audience',      'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Age, location, interests, demographics…','sort_order' => 2],
                ['field_key' => 'monthly_budget', 'label' => 'Monthly Ad Budget',    'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. AED 5,000 / month',                'sort_order' => 3],
                ['field_key' => 'kpi_target',     'label' => 'KPI Target',           'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. 50 leads, CPC < AED 2',            'sort_order' => 4],
            ],
            'Production' => [
                ['field_key' => 'shoot_type',          'label' => 'Shoot / Video Type',   'field_type' => 'select',      'options' => ['Short Reel (≤30s)','Medium Video (≤1min)','Long Video (1–2min)','Photo Shoot','Studio Session','Interview / Talking Head','Other'], 'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'target_audience',     'label' => 'Target Audience',      'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Target audience demographic & interests','sort_order' => 1],
                ['field_key' => 'location',            'label' => 'Location',             'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Studio, Client office, Outdoor',  'sort_order' => 2],
                ['field_key' => 'talent',              'label' => 'Talent / Actors',      'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'Names, or "No talent needed"',          'sort_order' => 3],
                ['field_key' => 'products_props',      'label' => 'Products / Props',     'field_type' => 'textarea',    'options' => null,                                                                                                                                    'placeholder' => 'Items, products or props to feature…', 'sort_order' => 4],
                ['field_key' => 'deliverable_format',  'label' => 'Deliverable Format(s)','field_type' => 'multiselect', 'options' => ['MP4 (Edited)','MOV','Raw + Edited','Photos (JPG)','Photos (RAW)'],                                                                'placeholder' => null,                                    'sort_order' => 5],
                ['field_key' => 'script',              'label' => 'Script',               'field_type' => 'select',      'options' => ['I will provide a script','Please write the script','No script needed'],                                                           'placeholder' => null,                                    'sort_order' => 6],
            ],
            'Social Media' => [
                ['field_key' => 'platforms',           'label' => 'Platform(s)',           'field_type' => 'multiselect', 'options' => ['Instagram','TikTok','Facebook','LinkedIn','Twitter/X','Snapchat'],                                                                'placeholder' => null,                                    'sort_order' => 0],
                ['field_key' => 'target_audience',     'label' => 'Target Audience',       'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Demographics, age range & interests','sort_order' => 1],
                ['field_key' => 'posts_per_month',     'label' => 'Posts / Month',         'field_type' => 'number',      'options' => null,                                                                                                                                    'placeholder' => 'e.g. 12',                               'sort_order' => 2],
                ['field_key' => 'reels_per_month',     'label' => 'Reels / Month',         'field_type' => 'number',      'options' => null,                                                                                                                                    'placeholder' => 'e.g. 4',                                'sort_order' => 3],
                ['field_key' => 'content_pillars',     'label' => 'Content Pillars',       'field_type' => 'text',        'options' => null,                                                                                                                                    'placeholder' => 'e.g. Educational, Promotional, Behind-the-scenes','sort_order' => 4],
                ['field_key' => 'scheduling',          'label' => 'Who Schedules Posts?',  'field_type' => 'select',      'options' => ['Our team schedules','Please schedule for us','Mix of both'],                                                                     'placeholder' => null,                                    'sort_order' => 5],
            ],
        ];
    }
}
