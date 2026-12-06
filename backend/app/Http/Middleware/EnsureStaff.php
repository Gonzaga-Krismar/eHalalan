<?php

namespace App\Http\Middleware;

use App\Domain\Shared\Services\Audit;
use App\Models\Setting;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/** Staff area: signed in, active, second factor passed, and not idle for more than 15 minutes. */
class EnsureStaff
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = Auth::guard('web')->user();

        if (! $user) {
            if (Auth::guard('voter')->check()) {
                Audit::log('Student account tried to open the staff area: /'.$request->path(), 'auth', null, 'rejected', [], Auth::guard('voter')->user());
                abort(403);
            }

            return $request->expectsJson() && ! $request->header('X-Inertia')
                ? response()->json(['error' => 'unauthenticated', 'message' => 'Please sign in.'], 401)
                : redirect()->guest('/admin/login');
        }

        $idle = (int) Setting::get('staff_idle_minutes', 15) * 60;
        $last = (int) $request->session()->get('staff_last_seen', time());
        if (! $user->is_active || ! $request->session()->get('staff_2fa_passed') || time() - $last > $idle) {
            $reason = ! $user->is_active ? 'Account disabled' : (time() - $last > $idle ? 'Signed out after 15 minutes of inactivity' : 'Second factor required');
            if ($reason !== 'Second factor required') {
                Audit::log($reason, 'auth', $user, 'rejected', [], $user);
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return $request->expectsJson() && ! $request->header('X-Inertia')
                ? response()->json(['error' => 'unauthenticated', 'message' => $reason], 401)
                : redirect($reason === 'Second factor required' ? '/admin/login/code' : '/admin/login')->with('error', $reason === 'Second factor required' ? null : $reason.'.');
        }

        $request->session()->put('staff_last_seen', time());

        return $next($request);
    }
}
