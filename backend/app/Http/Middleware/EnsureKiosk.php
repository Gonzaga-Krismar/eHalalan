<?php

namespace App\Http\Middleware;

use App\Models\KioskDevice;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** /onsite works only on devices an administrator registered as polling-place kiosks. */
class EnsureKiosk
{
    public const COOKIE = 'ehalalan_kiosk';

    public function handle(Request $request, Closure $next): Response
    {
        $token = (string) $request->cookie(self::COOKIE);
        $device = $token ? KioskDevice::query()->where('token_hash', hash('sha256', $token))->whereNull('revoked_at')->first() : null;
        if (! $device) {
            abort(403, 'This device is not registered as a polling-place kiosk.');
        }
        if (! $device->last_seen_at || $device->last_seen_at->lt(now()->subMinute())) {
            $device->forceFill(['last_seen_at' => now()])->save();
        }
        $request->attributes->set('kiosk', $device);

        return $next($request);
    }
}
