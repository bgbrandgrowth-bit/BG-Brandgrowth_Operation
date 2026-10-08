<?php

namespace App\Support;

class WorkStatus
{
    public const TASK_PENDING = 'pending';
    public const TASK_IN_PROGRESS = 'in_progress';
    public const TASK_REVIEW = 'review';
    public const TASK_COMPLETED = 'done';
    public const TASK_CANCELLED = 'cancelled';

    public const DELIVERABLE_PENDING = 'pending';
    public const DELIVERABLE_IN_PROGRESS = 'in_progress';
    public const DELIVERABLE_REVIEW = 'review';
    public const DELIVERABLE_COMPLETED = 'done';
    public const DELIVERABLE_CANCELLED = 'cancelled';

    public const REQUEST_NEW = 'new';
    public const REQUEST_SUBMITTED = 'new';
    public const REQUEST_APPROVED = 'approved';
    public const REQUEST_IN_REVIEW = 'in_review';
    public const REQUEST_CONVERTED = 'converted';
    public const REQUEST_COMPLETED = 'completed';
    public const REQUEST_REJECTED = 'rejected';

    public static function normalizeTask(?string $status): ?string
    {
        if ($status === null) {
            return null;
        }

        $key = strtolower(trim(str_replace('-', '_', $status)));

        return match ($key) {
            'completed', 'complete' => self::TASK_COMPLETED,
            'inprogress', 'overdue' => self::TASK_IN_PROGRESS,
            default => $key,
        };
    }

    public static function normalizeDeliverable(?string $status): ?string
    {
        if ($status === null) {
            return null;
        }

        $key = strtolower(trim(str_replace('-', '_', $status)));

        return match ($key) {
            'completed', 'complete' => self::DELIVERABLE_COMPLETED,
            'inprogress', 'overdue' => self::DELIVERABLE_IN_PROGRESS,
            default => $key,
        };
    }

    public static function normalizeRequest(?string $status): ?string
    {
        if ($status === null) {
            return null;
        }

        $key = strtolower(trim(str_replace('-', '_', $status)));

        return match ($key) {
            'submitted', 'new', 'pending', 'pending_triage', 'pending_review' => self::REQUEST_NEW,
            'working', 'approved', 'ready_to_convert' => self::REQUEST_APPROVED,
            'in_review' => self::REQUEST_IN_REVIEW,
            'converted' => self::REQUEST_CONVERTED,
            'completed', 'done' => self::REQUEST_COMPLETED,
            'rejected', 'cancelled', 'canceled' => self::REQUEST_REJECTED,
            default => $key,
        };
    }

    /**
     * Derive parent deliverable status from child task statuses.
     * Returns null when no task statuses are provided.
     *
     * @param iterable<string|null> $taskStatuses
     */
    public static function deriveDeliverableFromTaskStatuses(iterable $taskStatuses): ?string
    {
        $statuses = [];
        foreach ($taskStatuses as $status) {
            $normalized = self::normalizeTask($status);
            if ($normalized !== null && $normalized !== '') {
                $statuses[] = $normalized;
            }
        }

        if (count($statuses) === 0) {
            return null;
        }

        $active = array_values(array_filter($statuses, fn ($s) => $s !== self::TASK_CANCELLED));
        if (count($active) === 0) {
            return self::DELIVERABLE_CANCELLED;
        }

        $allCompleted = count(array_filter($active, fn ($s) => in_array($s, [self::TASK_COMPLETED, 'completed'], true))) === count($active);
        if ($allCompleted) {
            return self::DELIVERABLE_COMPLETED;
        }

        if (in_array(self::TASK_REVIEW, $active, true)) {
            return self::DELIVERABLE_REVIEW;
        }

        if (in_array(self::TASK_IN_PROGRESS, $active, true)) {
            return self::DELIVERABLE_IN_PROGRESS;
        }

        return self::DELIVERABLE_PENDING;
    }

    /**
     * Map converted request to a live client-facing request status using linked deliverable status.
     */
    public static function mapConvertedRequestToClientStatus(?string $deliverableStatus): string
    {
        $status = self::normalizeDeliverable($deliverableStatus);
        return match ($status) {
            self::DELIVERABLE_COMPLETED, 'completed' => self::REQUEST_COMPLETED,
            self::DELIVERABLE_REVIEW => self::REQUEST_IN_REVIEW,
            self::DELIVERABLE_CANCELLED => self::REQUEST_REJECTED,
            default => 'working',
        };
    }
}
