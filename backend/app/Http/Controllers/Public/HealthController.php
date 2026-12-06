<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/** JSON health check (DB, queue, mail, storage), polled by the kiosk "Connected" indicator. */
class HealthController extends Controller
{
    public function __invoke()
    {
        $check = function (callable $fn) {
            try {
                return $fn() ? 'ok' : 'down';
            } catch (Throwable) {
                return 'down';
            }
        };
        $checks = [
            'database' => $check(fn () => DB::select('select 1')),
            'queue' => $check(fn () => DB::table('jobs')->count() < 5000),
            'mail' => $check(fn () => (bool) config('mail.default')),
            'storage' => $check(fn () => Storage::disk('local')->put('health.txt', (string) time())),
        ];
        $ok = $checks['database'] === 'ok';

        return response()->json(['status' => $ok ? 'ok' : 'down', 'checks' => $checks, 'time' => now()->toIso8601String()], $ok ? 200 : 503)
            ->header('Cache-Control', 'no-store');
    }
}
