<?php

namespace App\Models;

use App\Support\WorkStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdDeliverable extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_deliverables';

    protected $appends = [
        'category',
    ];

    protected $fillable = [
        'crm_contract_id',
        'contract_period_id',
        'name',
        'type',
        'status',
        'due_date',
        'assigned_team',
        'notes',
        'quota_consumed',
        'sort_order',
        'request_date',
        'requested_by',
        'requested_by_user_id',
        'is_extra',
        'extra_charge',
        'is_carry_over',
        'carry_over_note',
        'deliverable_template_id',
        'catalogue_id',
        'credit_cost',
        'deduct_type',
        'credits_deducted',
        'is_topup',
        'topup_amount',
        'override_by',
        'override_reason',
        'assigned_to',
        'assigned_at',
        'assigned_by',
        'service_id',
        'completed_at',
        'completed_by',
        'qa_status',
        'reviewed_by',
        'reviewed_at',
        'revision_count',
        'root_cause_category',
        'blocked_flag',
        'blocker_reason',
        'original_due_date',
        'overdue_reason',
    ];

    protected $casts = [
        'due_date'           => 'date:Y-m-d',
        'original_due_date'  => 'date:Y-m-d',
        'completed_at'       => 'datetime',
        'reviewed_at'        => 'datetime',
        'revision_count'     => 'integer',
        'blocked_flag'       => 'boolean',
        'request_date'     => 'date:Y-m-d',
        'assigned_at'      => 'datetime',
        'quota_consumed'   => 'integer',
        'sort_order'       => 'integer',
        'is_extra'         => 'boolean',
        'is_carry_over'    => 'boolean',
        'extra_charge'     => 'decimal:2',
        'credit_cost'      => 'integer',
        'credits_deducted' => 'boolean',
        'is_topup'         => 'boolean',
        'topup_amount'     => 'decimal:2',
    ];

    public function setStatusAttribute($value): void
    {
        $this->attributes['status'] = WorkStatus::normalizeDeliverable($value);
    }

    public function getStatusAttribute($value): ?string
    {
        return WorkStatus::normalizeDeliverable($value);
    }

    // ─── Relationships ─────────────────────────────────────────────────

    public function assignedTo()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function period()
    {
        return $this->belongsTo(ContractPeriod::class, 'contract_period_id');
    }

    public function requestedByUser()
    {
        return $this->belongsTo(User::class, 'requested_by_user_id');
    }

    public function template()
    {
        return $this->belongsTo(DeliverableTemplate::class, 'deliverable_template_id');
    }

    public function service()
    {
        return $this->belongsTo(Service::class, 'service_id');
    }

    public function catalogue()
    {
        return $this->belongsTo(CreditCatalogue::class, 'catalogue_id');
    }

    public function overrideBy()
    {
        return $this->belongsTo(User::class, 'override_by');
    }

    public function topupRequests()
    {
        return $this->hasMany(CreditTopupRequest::class, 'deliverable_id');
    }

    public function tasks()
    {
        return $this->hasMany(ProdTask::class, 'prod_deliverable_id');
    }

    public function inboxItems()
    {
        return $this->hasMany(ProdRequestInbox::class, 'converted_deliverable_id');
    }

    public function taskGroups()
    {
        return $this->hasMany(ProdTaskGroup::class, 'prod_deliverable_id')->orderBy('order_index');
    }

    public function attachments()
    {
        return $this->hasMany(ProdTaskAttachment::class, 'prod_deliverable_id');
    }

    public function completedBy()
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function isOverdue(): bool
    {
        if (!$this->due_date) {
            return false;
        }
        if (in_array((string) $this->status, ['done', 'completed', 'cancelled'], true)) {
            return false;
        }
        $dueEnd = \Carbon\Carbon::parse($this->due_date)->endOfDay();
        return now()->gt($dueEnd);
    }

    public function getOverdueDaysAttribute(): int
    {
        if (!$this->due_date) {
            return 0;
        }
        $dueEnd = \Carbon\Carbon::parse($this->due_date)->endOfDay();
        $refTime = $this->completed_at ? \Carbon\Carbon::parse($this->completed_at) : now();
        if ($refTime->lte($dueEnd)) {
            return 0;
        }
        return (int) max(1, \Carbon\Carbon::parse($this->due_date)->startOfDay()->diffInDays($refTime->startOfDay()));
    }

    public function isCompletedLate(): bool
    {
        if (!$this->due_date || !$this->completed_at) {
            return false;
        }
        return \Carbon\Carbon::parse($this->completed_at)->gt(\Carbon\Carbon::parse($this->due_date)->endOfDay());
    }

    public bool $isSyncingFromTasks = false;
    public ?ProdTask $triggerTask = null;
    public ?string $triggerTaskTitle = null;

    public function syncStatusFromTasks(?int $actorId = null, ?ProdTask $triggerTask = null): void
    {
        $this->isSyncingFromTasks = true;
        if ($triggerTask) {
            $this->triggerTask = $triggerTask;
            $this->triggerTaskTitle = $triggerTask->title;
        }
        $nextStatus = WorkStatus::deriveDeliverableFromTaskStatuses(
            $this->tasks()->whereNull('deleted_at')->pluck('status')
        );

        if ($nextStatus !== null) {
            $isNowDone = in_array($nextStatus, ['done', 'completed'], true);
            $wasDone   = in_array((string) $this->status, ['done', 'completed'], true);

            if ((string) $this->status !== $nextStatus) {
                $extra = [];
                if ($isNowDone && !$wasDone) {
                    $maxTaskCompletedAt = $this->tasks()->whereNull('deleted_at')->max('completed_at');
                    $dueEnd = $this->due_date ? \Carbon\Carbon::parse($this->due_date)->endOfDay() : null;
                    if ($maxTaskCompletedAt && $dueEnd && \Carbon\Carbon::parse($maxTaskCompletedAt)->lte($dueEnd)) {
                        $extra['completed_at'] = \Carbon\Carbon::parse($maxTaskCompletedAt);
                    } else {
                        $extra['completed_at'] = $maxTaskCompletedAt ? \Carbon\Carbon::parse($maxTaskCompletedAt) : now();
                    }
                    $extra['completed_by'] = $actorId ?: \Illuminate\Support\Facades\Auth::id();
                } elseif (!$isNowDone && $wasDone) {
                    $extra['completed_at'] = null;
                    $extra['completed_by'] = null;
                }
                $this->update(array_merge(['status' => $nextStatus], $extra));
            }
        }
    }

    public function getCategoryAttribute(): string
    {
        return $this->resolveCategory();
    }

    public function resolveCategory(): string
    {
        // 1. Direct Service relationship on deliverable
        if ($this->relationLoaded('service') && $this->service?->category) {
            return trim($this->service->category);
        }
        if ($this->service_id) {
            $cat = Service::where('id', $this->service_id)->value('category');
            if ($cat && trim($cat) !== '') {
                return trim($cat);
            }
        }

        // 2. Converted from ProdRequestInbox -> service relationship
        if ($this->relationLoaded('inboxItems')) {
            foreach ($this->inboxItems as $inbox) {
                if ($inbox->service?->category && trim($inbox->service->category) !== '') {
                    return trim($inbox->service->category);
                }
            }
        } else {
            $inboxCat = ProdRequestInbox::where('converted_deliverable_id', $this->id)
                ->whereNotNull('service_id')
                ->with('service:id,category')
                ->first()?->service?->category;
            if ($inboxCat && trim($inboxCat) !== '') {
                return trim($inboxCat);
            }
        }

        // 3. Deliverable Template category
        if ($this->relationLoaded('template') && $this->template?->category) {
            return self::formatCategoryName(trim($this->template->category));
        }
        if ($this->deliverable_template_id) {
            $tCat = DeliverableTemplate::where('id', $this->deliverable_template_id)->value('category');
            if ($tCat && trim($tCat) !== '') {
                return self::formatCategoryName(trim($tCat));
            }
        }

        // 4. Contract service category
        if ($this->relationLoaded('contract') && $this->contract?->serviceModel?->category) {
            return trim($this->contract->serviceModel->category);
        }

        // 5. Name keyword heuristics (corrects deliverables whose type was defaulted to video-content)
        $lowerName = mb_strtolower((string) $this->name);
        if (preg_match('/\b(poster|artwork|sticker|banner|logo|print|graphic|design|flyer|brochure)\b/u', $lowerName) ||
            preg_match('/(បដា|រូបភាព|ក្រាហ្វិក|ឡូហ្គោ|ស្ទីកឃ័រ|ផ្ទាំងផ្សាយ)/u', $lowerName)) {
            return 'Design Production';
        }
        if (preg_match('/\b(video|tiktok|reel|short|film|shooting|camera|footage)\b/u', $lowerName) ||
            preg_match('/(វីដេអូ|ថត|កាត់ត)/u', $lowerName)) {
            return 'Video Production';
        }
        if (preg_match('/\b(boost|ad|ads|campaign|facebook|fb|meta|sponsor)\b/u', $lowerName) ||
            preg_match('/(ប៊ូស|ផ្សាយពាណិជ្ជកម្ម)/u', $lowerName)) {
            return 'Digital Marketing';
        }
        if (preg_match('/\b(plan|calendar|strategy|schedule)\b/u', $lowerName) ||
            preg_match('/(ផែនការ|កាលវិភាគ)/u', $lowerName)) {
            return 'Content Strategy & Planning';
        }

        // 6. Fallback: map deliverable type slug to human category name
        if ($this->type && trim($this->type) !== '') {
            return self::formatCategoryName(trim($this->type));
        }

        return 'Other';
    }

    public static function formatCategoryName(string $val): string
    {
        $val = trim($val);
        $slugMap = [
            'design-production'         => 'Design Production',
            'video-production'          => 'Video Production',
            'video-content'             => 'Video Production',
            'content-creation'          => 'Content Creation',
            'social-media'              => 'Social Media',
            'digital-marketing'         => 'Digital Marketing',
            'performance-marketing'     => 'Performance Marketing',
            'photo-shooting'            => 'Photo Shooting',
            'artworks-logo'             => 'Artworks logo',
            'it-support'                => 'IT Support',
            'strategy-and-planning'     => 'Strategy and Planning',
            'strategy-planning'         => 'Strategy & Planning',
            'content-strategy-planning' => 'Content Strategy & Planning',
            'content-production'        => 'Content Production',
            'graphic-design'            => 'Graphic Design',
            'social-media-content'      => 'Social Media Content',
            'social-media-management'   => 'Social Media Management',
            'local-seo-google-business' => 'Local SEO / Google Business',
            'paid-advertising'          => 'Paid Advertising',
            'community-management'      => 'Community Management',
            'reputation-management'     => 'Reputation Management',
            'campaign-management'       => 'Campaign Management',
            'analytics-reporting'       => 'Analytics & Reporting',
            'content-support-revisions' => 'Content Support / Revisions',
            'post'                      => 'Social Media',
            'video'                     => 'Video Production',
            'design'                    => 'Design Production',
            'other'                     => 'Other',
        ];

        $lower = strtolower($val);
        if (isset($slugMap[$lower])) {
            return $slugMap[$lower];
        }

        $known = ServiceCategory::where('slug', $val)->orWhere('name', $val)->value('name');
        if ($known) {
            return $known;
        }

        return ucwords(str_replace(['-', '_'], ' ', $val));
    }
}
