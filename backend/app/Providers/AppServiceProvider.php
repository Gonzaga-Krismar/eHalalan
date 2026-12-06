<?php

namespace App\Providers;

use App\Models\Setting;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        Model::preventLazyLoading(! app()->isProduction());
        if (app()->isProduction() || str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        // NFR-11: code requests limited per student ID and per IP; verification per IP + ID.
        RateLimiter::for('codes', function (Request $r) {
            $per = (int) Setting::get('code_requests_per_window', 3);
            $mins = (int) Setting::get('code_request_window_minutes', 10);
            $id = strtoupper((string) ($r->input('student_id') ?? $r->input('receipt_code') ?? ''));

            return [
                Limit::perMinutes($mins, $per)->by('codes:id:'.$id),
                Limit::perMinutes($mins, $per * 5)->by('codes:ip:'.$r->ip()),
            ];
        });
        RateLimiter::for('verify', fn (Request $r) => [
            Limit::perMinute(10)->by('verify:ip:'.$r->ip()),
            Limit::perMinutes(10, 15)->by('verify:id:'.strtoupper((string) $r->input('student_id', $r->session()->get('login_student_id', '')))),
        ]);
        RateLimiter::for('staff-login', fn (Request $r) => [
            Limit::perMinute(5)->by('staff:'.strtolower((string) $r->input('email')).'|'.$r->ip()),
            Limit::perMinutes(10, 20)->by('staff-ip:'.$r->ip()),
        ]);
        RateLimiter::for('submit', fn (Request $r) => Limit::perMinute(20)->by('submit:'.$r->ip().'|'.$r->session()->getId()));
        RateLimiter::for('public', fn (Request $r) => Limit::perMinute(240)->by('public:'.$r->ip()));
    }
}
