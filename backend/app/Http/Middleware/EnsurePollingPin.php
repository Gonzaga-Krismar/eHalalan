<?php

namespace App\Http\Middleware;

use App\Domain\Shared\Enums\StaffRole;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePollingPin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless(
            $user instanceof User
                && $user->hasRole(StaffRole::PollingOfficer->value)
                && $user->college,
            403,
        );

        if (! $user->polling_pin_hash || ! (bool) $request->session()->get('polling_pin_unlocked', false)) {
            return $request->expectsJson() && ! $request->header('X-Inertia')
                ? response()->json(['error' => 'polling_pin_locked', 'message' => 'Unlock the polling screen with your PIN.'], 423)
                : redirect('/admin/polling/pin');
        }

        return $next($request);
    }
}
