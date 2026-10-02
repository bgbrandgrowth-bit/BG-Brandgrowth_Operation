<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    /**
     * Handle an incoming request.
     * 
     * Usage: Route::middleware('role:admin,manager')
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     * @param  string  ...$roles
     */
    public function handle(Request $request, Closure $next, ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.'
            ], 401);
        }

        if (empty($roles)) {
            return $next($request);
        }

        // Role middleware must match explicit role slugs only.
        // Do not apply manager alias expansion here (e.g. *_manager), otherwise
        // domain roles like production_manager can unintentionally pass role:manager.
        $normalized = array_values(array_unique(array_filter(array_map(
            static fn ($role) => strtolower(trim((string) $role)),
            $roles
        ))));

        $hasExactRole = !empty($normalized)
            && $user->roles()->whereIn('slug', $normalized)->exists();

        if (!$hasExactRole) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to access this resource.'
            ], 403);
        }

        return $next($request);
    }
}
