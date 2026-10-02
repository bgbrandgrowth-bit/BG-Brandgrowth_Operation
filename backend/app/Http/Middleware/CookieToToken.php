<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CookieToToken
{
    /**
     * Handle an incoming request.
     *
     * Extract auth token from httpOnly cookie and add to Authorization header
     * This allows Sanctum to authenticate requests using cookie-based tokens
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Check if auth token exists in cookie
        if ($request->hasCookie('auth_token') && !$request->bearerToken()) {
            $token = $request->cookie('auth_token');
            // Add token to Authorization header for Sanctum
            $request->headers->set('Authorization', 'Bearer ' . $token);
        }

        return $next($request);
    }
}
