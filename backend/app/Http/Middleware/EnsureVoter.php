<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureVoter
{
    public function handle(Request $request, Closure $next): Response
    {
        $voter = Auth::guard('voter')->user();
        if (! $voter || ! $voter->isActivated() && ! $request->session()->get('kiosk_voter')) {
            Auth::guard('voter')->logout();

            return $request->expectsJson() && ! $request->header('X-Inertia')
                ? response()->json(['error' => 'unauthenticated', 'message' => 'Please sign in with your student ID.'], 401)
                : redirect()->guest('/vote');
        }

        return $next($request);
    }
}
