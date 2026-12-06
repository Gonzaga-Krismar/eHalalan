<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Election;
use App\Support\Context;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

/** Public landing page and election home (A.1). */
class HomeController extends Controller
{
    public function index(): Response
    {
        $data = Cache::remember(Context::cacheKey('home'), 60, function () {
            $election = Election::current();

            return [
                'deadlines' => $election ? $election->phases()->get()
                    ->map(fn ($p) => ['key' => $p->phase, 'label' => Context::phaseLabel($p->phase), 'starts_at' => $p->starts_at->toIso8601String(), 'ends_at' => $p->ends_at?->toIso8601String()])
                    ->values() : [],
                'announcements' => Announcement::query()->public()->latest('published_at')->latest('publish_at')->limit(5)
                    ->get(['id', 'title', 'slug', 'type', 'published_at', 'publish_at']),
                'stats' => $election ? [
                    'positions' => $election->positions()->count(),
                    'candidates' => $election->candidates()->where('status', 'qualified')->count(),
                ] : null,
            ];
        });

        return Inertia::render('public/Home', $data);
    }
}
