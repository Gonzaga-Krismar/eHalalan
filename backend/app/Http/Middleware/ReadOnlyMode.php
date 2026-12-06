<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Global read-only / maintenance switch (Design §Failover): blocks writes, keeps reading available. */
class ReadOnlyMode
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethodSafe() || ! Setting::get('read_only', false)) {
            return $next($request);
        }
        // Staff must still be able to sign in and switch the mode off.
        if ($request->is('admin/login', 'admin/login/code', 'admin/logout', 'admin/maintenance')) {
            return $next($request);
        }
        $msg = 'eHALALAN is in read-only mode for maintenance. Nothing was saved. Please try again later.';

        return $request->expectsJson() && ! $request->header('X-Inertia')
            ? response()->json(['error' => 'read_only', 'message' => $msg], 503)
            : back()->with('error', $msg);
    }
}
