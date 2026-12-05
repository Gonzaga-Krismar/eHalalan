// Failure and edge toggles read by mock/api/*. Toggled from the Demo bar (Scenarios tab).
export type ScenarioKey =
  | 'slow_network' | 'server_down' | 'lost_response' | 'confirm_timeout' | 'not_recorded'
  | 'email_down' | 'email_bounced' | 'duplicate_attempt' | 'count_mismatch' | 'tie'
  | 'empty_lists' | 'campus_down' | 'recovery_mode' | 'fast_timers';

export const SCENARIOS: Array<{ key: ScenarioKey; label: string; effect: string }> = [
  { key: 'slow_network', label: 'Slow network', effect: 'Every call takes 2–4 s (skeletons, spinners)' },
  { key: 'server_down', label: 'Server down', effect: 'Every call returns 503 (calm unavailable screen)' },
  { key: 'lost_response', label: 'Lost response', effect: 'Ballot stays "Checking" for 8 s, then Recorded' },
  { key: 'confirm_timeout', label: 'Confirm timeout', effect: 'Ballot stays "Checking" over 60 s' },
  { key: 'not_recorded', label: 'Not recorded', effect: 'Ballot status returns Not recorded' },
  { key: 'email_down', label: 'Email down', effect: 'No codes delivered; banner on sign-in' },
  { key: 'email_bounced', label: 'Email bounced', effect: "Lea's code bounces → Needs attention" },
  { key: 'duplicate_attempt', label: 'Duplicate attempt', effect: "Second pending request for Lea's ID; Today spike alert" },
  { key: 'count_mismatch', label: 'Count mismatch', effect: 'College F: 1,350 records vs 1,347 ballots → certification blocked' },
  { key: 'tie', label: 'Tie', effect: 'College C councilor 512–512 (on by default)' },
  { key: 'empty_lists', label: 'Empty lists', effect: 'List endpoints return [] (empty states)' },
  { key: 'campus_down', label: 'Campus network down', effect: 'On-site check-in fails; remote voting fine' },
  { key: 'recovery_mode', label: 'Recovery mode', effect: 'System starts in Recovery mode; voting closed' },
  { key: 'fast_timers', label: 'Fast timers', effect: 'Idle and expiry timers run 10× faster' },
];

export const DEFAULT_SCENARIOS: Record<ScenarioKey, boolean> = Object.fromEntries(
  SCENARIOS.map((s) => [s.key, s.key === 'tie']),
) as Record<ScenarioKey, boolean>;
