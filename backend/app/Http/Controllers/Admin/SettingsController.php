<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\Election;
use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** System settings: limits, code lifetimes, windows, the current election and maintenance mode. */
class SettingsController extends Controller
{
    public const KEYS = [
        'code_ttl_minutes' => ['integer', 'between:2,30'],
        'onsite_code_ttl_minutes' => ['integer', 'between:1,30'],
        'code_max_attempts' => ['integer', 'between:3,10'],
        'code_requests_per_window' => ['integer', 'between:1,20'],
        'code_request_window_minutes' => ['integer', 'between:1,60'],
        'staff_idle_minutes' => ['integer', 'between:5,60'],
        'complaint_window_hours' => ['integer', 'between:1,168'],
        'meeting_notice_days' => ['integer', 'between:1,14'],
        'kiosk_reset_seconds' => ['integer', 'between:5,60'],
        'kiosk_session_minutes' => ['integer', 'between:3,30'],
    ];

    public function index()
    {
        return Inertia::render('admin/system/Settings', [
            'values' => collect(array_keys(self::KEYS))->mapWithKeys(fn ($k) => [$k => (int) Setting::get($k)]),
            'calendarRules' => array_merge(config('ehalalan.calendar_rules'), (array) Setting::get('calendar_rules', [])),
            'currentElectionId' => Election::current()?->id,
            'elections' => Election::query()->orderByDesc('start_at')->get(['id', 'name', 'status']),
            'readOnly' => (bool) Setting::get('read_only', false),
        ]);
    }

    public function update(Request $request)
    {
        $rules = collect(self::KEYS)->mapWithKeys(fn ($r, $k) => ["values.$k" => ['required', ...$r]])->all() + [
            'current_election_id' => ['nullable', 'uuid', 'exists:elections,id'],
            'calendar_rules.campaign_max_days' => ['required', 'integer', 'between:1,60'],
            'calendar_rules.freeze_days_before_voting' => ['required', 'integer', 'between:0,60'],
            'calendar_rules.miting_min_days_before' => ['required', 'integer', 'between:0,30'],
            'calendar_rules.proclamation_max_days' => ['required', 'integer', 'between:0,30'],
            'calendar_rules.complaint_hours' => ['required', 'integer', 'between:1,168'],
        ];
        $data = $request->validate($rules);
        foreach ($data['values'] as $k => $v) {
            Setting::put($k, (int) $v);
        }
        Setting::put('calendar_rules', array_map('intval', $data['calendar_rules']));
        Setting::put('current_election_id', $data['current_election_id'] ?? null);
        Audit::log('Updated system settings', 'system', null, 'success', $data);

        return back()->with('success', 'Settings saved.');
    }

    public function maintenance(Request $request)
    {
        $data = $request->validate(['enabled' => ['required', 'boolean'], 'reason' => ['required', 'string', 'min:5', 'max:500']]);
        Setting::put('read_only', $data['enabled']);
        Audit::log(($data['enabled'] ? 'Turned on' : 'Turned off').' read-only mode: '.$data['reason'], 'system');

        return back()->with('success', $data['enabled'] ? 'Read-only mode is on.' : 'Read-only mode is off.');
    }
}
