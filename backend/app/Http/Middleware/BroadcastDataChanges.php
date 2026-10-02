<?php

namespace App\Http\Middleware;

use App\Events\DataChanged;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * After every successful mutating API request (POST / PUT / PATCH / DELETE)
 * made by an authenticated user, broadcast a DataChanged event to the
 * Soketi WebSocket channel so all connected browser clients refresh instantly.
 *
 * Wrapped in try/catch so a downed WebSocket server never breaks API responses.
 */
class BroadcastDataChanges
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (
            in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)
            && $response->getStatusCode() < 400
            && $request->user()
        ) {
            try {
                $resource = $this->deriveResource($request);
                $action   = match ($request->method()) {
                    'POST'   => 'created',
                    'DELETE' => 'deleted',
                    default  => 'updated',
                };
                broadcast(new DataChanged($resource, $action));
            } catch (\Throwable) {
                // Never let a broadcast failure break the HTTP response
            }
        }

        return $response;
    }

    /** Extract the primary resource name from the URL path. */
    private function deriveResource(Request $request): string
    {
        $segments = array_values(array_filter(
            explode('/', $request->path()),
            fn($s) => $s !== '' && $s !== 'api'
        ));

        // Skip namespace-only segments and numeric IDs
        $prefixes = ['admin', 'crm', 'work', 'people', 'reports', 'training', 'client-portal'];

        foreach ($segments as $segment) {
            if (!in_array($segment, $prefixes, true) && !is_numeric($segment)) {
                return $segment;
            }
        }

        return $segments[0] ?? 'unknown';
    }
}
