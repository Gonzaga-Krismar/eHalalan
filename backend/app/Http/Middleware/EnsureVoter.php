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
        // Kiosk sessions exist only to cast one on-site ballot; they never reach account pages.
        if ($voter && $request->session()->get('kiosk_voter')) {
            abort(403, 'Kiosk sessions can only be used for the on-site ballot.');
        }
        if (! $voter || ! $voter->isActivated()) {
            Auth::guard('voter')->logout();

            return $request->expectsJson() && ! $request->header('X-Inertia')
                ? response()->json(['error' => 'unauthenticated', 'message' => 'Please sign in with your student ID.'], 401)
                : redirect()->guest('/vote');
        }

        return $next($request);
    }
}
