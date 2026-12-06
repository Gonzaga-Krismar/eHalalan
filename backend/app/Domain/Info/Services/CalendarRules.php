<?php

namespace App\Domain\Info\Services;

use App\Models\Setting;
use Illuminate\Support\Carbon;

/**
 * Election calendar "Code check" (A.3). Rule values are configurable (settings key calendar_rules).
 * Each result: status ok|fail|info|null, label, reason (when failing), rule reference.
 */
class CalendarRules
{
    public const REFS = [
        'election_period' => 'Art. II §1',
        'filing' => 'Art. II §5',
        'screening' => 'Art. IV §6',
        'campaign' => 'Art. IV §2C',
        'voter_list_freeze' => 'Art. II §6',
        'miting_de_avance' => 'Art. II §10',
        'voting' => null,
        'proclamation' => 'Art. III §2K',
        'complaints' => 'Art. III §2L',
    ];

    /** @param array<string, array{starts_at: ?Carbon, ends_at: ?Carbon}> $p */
    public function check(array $p): array
    {
        $r = array_merge(config('ehalalan.calendar_rules'), (array) Setting::get('calendar_rules', []));
        $start = fn ($k) => $p[$k]['starts_at'] ?? null;
        $end = fn ($k) => $p[$k]['ends_at'] ?? $p[$k]['starts_at'] ?? null;
        $days = fn (?Carbon $a, ?Carbon $b) => $a && $b ? (int) $a->copy()->startOfDay()->diffInDays($b->copy()->startOfDay(), false) : null;
        $voting = $start('voting');
        $out = [];

        $months = $r['election_months'];
        $monthNames = Carbon::create(2000, $months[0])->format('F').'–'.Carbon::create(2000, end($months))->format('F');
        $inMonths = fn (?Carbon $d) => $d && in_array((int) $d->month, $months, true);
        $out['election_period'] = $this->res(
            $inMonths($start('election_period')) && (! ($p['election_period']['ends_at'] ?? null) || $inMonths($p['election_period']['ends_at'])),
            $monthNames, "The election period must fall within {$monthNames}."
        );

        $out['filing'] = $this->res(
            $end('filing') && $start('campaign') && $end('filing')->lt($start('campaign')),
            'ends before campaign', 'Filing must end before the campaign period starts.'
        );

        $out['screening'] = ['status' => 'info', 'label' => 'Set by ELECOM', 'reason' => null];

        $campaignDays = $days($start('campaign'), $end('campaign'));
        $campaignDays = $campaignDays === null ? null : $campaignDays + 1;
        $out['campaign'] = $this->res(
            $campaignDays !== null && $campaignDays >= 1 && $campaignDays <= $r['campaign_max_days'],
            "max {$r['campaign_max_days']}", "The campaign runs {$campaignDays} days. The Election Code allows at most {$r['campaign_max_days']}."
        ) + ['days' => $campaignDays];

        $freeze = $days($start('voter_list_freeze'), $voting);
        $out['voter_list_freeze'] = $this->res(
            $freeze !== null && $freeze >= $r['freeze_days_before_voting'],
            "{$r['freeze_days_before_voting']} days before", "The voter list must be frozen at least {$r['freeze_days_before_voting']} days before voting."
        );

        $miting = $days($start('miting_de_avance'), $voting);
        $out['miting_de_avance'] = $this->res(
            $miting !== null && $miting >= $r['miting_min_days_before'],
            "{$r['miting_min_days_before']}+ days before", "The Miting de avance must be at least {$r['miting_min_days_before']} days before voting."
        );

        $out['voting'] = ['status' => null, 'label' => null, 'reason' => null];

        $proc = $days($end('voting'), $end('proclamation'));
        $out['proclamation'] = $this->res(
            $proc !== null && $proc >= 0 && $proc <= $r['proclamation_max_days'],
            $this->ordinal($r['proclamation_max_days']).' day', "Proclamation must be within {$r['proclamation_max_days']} days after voting."
        );

        $out['complaints'] = ['status' => 'info', 'label' => "{$r['complaint_hours']} h after results", 'reason' => null];

        foreach ($out as $k => &$v) {
            $v['rule'] = self::REFS[$k] ?? null;
        }

        return $out;
    }

    public function failures(array $results): array
    {
        return array_keys(array_filter($results, fn ($r) => $r['status'] === 'fail'));
    }

    private function res(bool $ok, string $label, string $reason): array
    {
        return ['status' => $ok ? 'ok' : 'fail', 'label' => $label, 'reason' => $ok ? null : $reason];
    }

    private function ordinal(int $n): string
    {
        return $n.(in_array($n % 100, [11, 12, 13]) ? 'th' : ([1 => 'st', 2 => 'nd', 3 => 'rd'][$n % 10] ?? 'th'));
    }
}
