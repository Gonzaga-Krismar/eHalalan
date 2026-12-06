<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Info\Services\CalendarRules;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\ElectionPhase;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/** Election calendar with Election Code checks (A.3, FR-02). */
class CalendarController extends Controller
{
    public function edit(CalendarRules $rules)
    {
        $election = Context::adminElectionOrFail();
        $phases = $election->phases()->get()->keyBy('phase');
        $rows = collect(array_keys(ElectionPhase::LABELS))->map(fn ($k) => [
            'key' => $k,
            'label' => ElectionPhase::LABELS[$k],
            'starts_at' => $phases[$k]?->starts_at?->format('Y-m-d\TH:i'),
            'ends_at' => $phases[$k]?->ends_at?->format('Y-m-d\TH:i'),
        ]);

        return Inertia::render('admin/info/Calendar', [
            'rows' => $rows,
            'checks' => $rules->check($phases->map(fn ($p) => ['starts_at' => $p->starts_at, 'ends_at' => $p->ends_at])->all()),
            'refs' => CalendarRules::REFS,
            'ruleValues' => config('ehalalan.calendar_rules'),
        ]);
    }

    public function update(Request $request, CalendarRules $rules)
    {
        $election = Context::adminElectionOrFail();
        $data = $request->validate([
            'phases' => ['required', 'array'],
            'phases.*.starts_at' => ['required', 'date'],
            'phases.*.ends_at' => ['nullable', 'date', 'after_or_equal:phases.*.starts_at'],
            'override_reason' => ['nullable', 'string', 'max:500'],
        ]);
        $input = collect($data['phases'])->only(array_keys(ElectionPhase::LABELS))
            ->map(fn ($p) => ['starts_at' => Carbon::parse($p['starts_at']), 'ends_at' => ! empty($p['ends_at']) ? Carbon::parse($p['ends_at']) : null]);
        $failed = $rules->failures($rules->check($input->all()));

        if ($failed) {
            if (! $request->user()->can('calendar.override')) {
                throw new DomainError('code_check_failed', 'Some dates break the Election Code. Fix them, or ask the Chief Commissioner to override with a reason.', 422, ['failed' => $failed]);
            }
            if (! trim((string) ($data['override_reason'] ?? ''))) {
                throw new DomainError('reason_required', 'Give a reason to override the Code check.', 422, ['failed' => $failed]);
            }
        }

        DB::transaction(function () use ($election, $input) {
            $order = array_flip(array_keys(ElectionPhase::LABELS));
            foreach ($input as $key => $p) {
                ElectionPhase::query()->updateOrCreate(
                    ['election_id' => $election->id, 'phase' => $key],
                    ['starts_at' => $p['starts_at'], 'ends_at' => $p['ends_at'], 'rule_ref' => CalendarRules::REFS[$key] ?? null, 'sort_order' => $order[$key]],
                );
            }
            // Voting dates drive the election itself; the freeze date drives the registry lock.
            if (isset($input['voting'])) {
                $election->update(['start_at' => $input['voting']['starts_at'], 'end_at' => $input['voting']['ends_at'] ?? $input['voting']['starts_at']->copy()->setTime(17, 0)]);
            }
            if (isset($input['voter_list_freeze'])) {
                $election->update(['voter_list_frozen_at' => $input['voter_list_freeze']['starts_at']]);
            }
        });

        Audit::log($failed ? 'Saved election calendar with Code check override: '.$data['override_reason'] : 'Saved election calendar', 'info', $election, 'success', ['failed_checks' => $failed]);
        Cache::increment('public_cache_version');

        return back()->with('success', $failed ? 'Saved with override.' : 'Calendar saved.');
    }
}
