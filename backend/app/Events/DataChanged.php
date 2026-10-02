<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Queue\SerializesModels;

/**
 * Broadcast immediately (no queue) whenever data is mutated via the API.
 * The middleware BroadcastDataChanges fires this after every successful
 * POST / PUT / PATCH / DELETE request made by an authenticated user.
 */
class DataChanged implements ShouldBroadcastNow
{
    use SerializesModels;

    public string $resource;
    public string $action;

    public function __construct(string $resource, string $action = 'updated')
    {
        $this->resource = $resource;
        $this->action   = $action;
    }

    public function broadcastOn(): Channel
    {
        return new Channel('data-updates');
    }

    /** Use a short, dot-prefixed name so the frontend can listen with ".DataChanged" */
    public function broadcastAs(): string
    {
        return 'DataChanged';
    }
}
