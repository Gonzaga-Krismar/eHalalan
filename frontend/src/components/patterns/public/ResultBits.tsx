// Result pieces shared by PUB-12 (full results), PUB-13 (reveal) and PUB-14 (officials).
// Scan first (one row per position), detail on demand. Every position gets the same row.
import { ChevronDown, Trophy } from 'lucide-react';
import { Callout, PARTY_STYLE, PartyTag, partyKey } from '@/components/ui';
import type { PartyKey } from '@/components/ui/Avatar';
import { BarList } from '@/components/patterns';
import { fmtNumber } from '@/lib/format';
import type { CandidateCard } from '@/mock/api';
import type { Position, PositionResult } from '@/data/types';

export function WinnerBadge({ label = 'Winner' }: { label?: string }) {
  return <span className="inline-flex items-center gap-1 rounded-badge bg-gold px-1.5 py-0.5 align-middle text-[12px] font-extrabold text-[#3A2A00]"><Trophy className="size-3.5" aria-hidden />{label}</span>;
}

export function candName(candidates: CandidateCard[], id: string): string {
  if (id === 'yes') return 'Yes';
  if (id === 'no') return 'No';
  return candidates.find((c) => c.id === id)?.name ?? 'Candidate';
}

const method = (m: string) => m.replace(/_/g, ' ');

/** One-line outcome: "Dominic Salonga" · "Tie · 512 each · decided by ELECOM". */
export function outcomeLine(pr: PositionResult, candidates: CandidateCard[]): string {
  if (pr.tie && !pr.tie.resolved) return `Tie · ${fmtNumber(pr.rows[0]?.votes)} each · decided by ELECOM`;
  if (pr.tie?.resolved) return `Tie · ${candName(candidates, pr.tie.resolved.winner_id)} by ${method(pr.tie.resolved.method)}`;
  return pr.rows.filter((r) => r.winner).map((r) => candName(candidates, r.candidate_id)).join(', ');
}

export function raceNote(position: Position, pr: PositionResult): string {
  if (pr.uncontested) return 'Uncontested';
  if (position.kind === 'question') return position.question_text ?? 'Yes or No';
  if (position.seats > 1) return `Top ${position.seats} elected`;
  if (pr.tie) return 'Tie';
  return pr.margin ? `Won by ${fmtNumber(pr.margin)} votes` : '';
}

/** Every vote for one position, blank votes in grey, with the "Chart / Table" switch of the shared chart. */
export function PositionDetail({ position, pr, candidates }: { position: Position; pr: PositionResult; candidates: CandidateCard[] }) {
  const data = [
    ...pr.rows.map((r) => {
      const c = candidates.find((x) => x.id === r.candidate_id);
      const badge = r.winner ? <WinnerBadge label={position.seats > 1 || pr.uncontested ? 'Elected' : 'Winner'} /> : null;
      return {
        label: candName(candidates, r.candidate_id), value: r.votes,
        display: pr.uncontested ? `${fmtNumber(r.votes)} votes` : `${fmtNumber(r.votes)} · ${r.pct.toFixed(1)}%`,
        color: c ? PARTY_STYLE[partyKey(c.party_id)].dot : '#14663C',
        // the badge sits on the party line, so a long name never pushes it out of sight on a phone
        sub: c || badge ? <span className="flex flex-wrap items-center gap-x-2">{c && (c.party?.name ?? 'Independent')}{badge}</span> : undefined,
      };
    }),
    { label: 'Left blank', value: pr.blank_votes, display: fmtNumber(pr.blank_votes), color: '#AEAEB2' },
  ];
  const summary = `${position.name}: ${pr.rows.map((r) => `${candName(candidates, r.candidate_id)} ${fmtNumber(r.votes)} votes, ${r.pct.toFixed(1)} percent${r.winner ? ', elected' : ''}`).join('; ')}. Left blank ${fmtNumber(pr.blank_votes)}.`;
  return (
    <div className="flex flex-col gap-3">
      {pr.tie && (
        <Callout tone="warning" title={`Tie · ${fmtNumber(pr.rows[0]?.votes)} votes each`}>
          {pr.tie.resolved ? `Resolved by ${method(pr.tie.resolved.method)} on ${pr.tie.resolved.on}: ${candName(candidates, pr.tie.resolved.winner_id)}. ${pr.tie.resolved.note}` : 'ELECOM decides the winner under the Election Code. The decision will be posted here.'}
        </Callout>
      )}
      {pr.threshold && <Callout tone={pr.threshold.met ? 'success' : 'warning'}>{pr.threshold.label}</Callout>}
      <BarList data={data} summary={summary} />
      <p className="text-[13px] text-ink-3">Percentages are a share of votes for candidates only. Blank votes are shown in grey.</p>
    </div>
  );
}

/** One position in the "Who won" list. Opens to show every vote. */
export function ResultEntry({ position, pr, candidates, defaultOpen, note }: { position: Position; pr: PositionResult; candidates: CandidateCard[]; defaultOpen?: boolean; note?: string }) {
  const winners = pr.rows.filter((r) => r.winner);
  const openTie = !!pr.tie && !pr.tie.resolved;
  const multi = winners.length > 1;
  const figure = openTie ? `${fmtNumber(pr.rows[0]?.votes)} each` : pr.uncontested ? fmtNumber(winners[0]?.votes) : multi ? `${winners.length} elected` : winners[0] ? `${winners[0].pct.toFixed(1)}%` : '';
  const under = openTie ? 'Tie' : pr.tie ? 'Tie resolved' : pr.uncontested ? 'votes · uncontested' : !multi && pr.margin ? `won by ${fmtNumber(pr.margin)}` : '';
  return (
    <details open={defaultOpen} className="group">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-ink-3">{position.name}{note ? ` · ${note}` : ''}</span>
          {openTie ? <span className="block text-[17px] font-extrabold text-ink">Tie · ELECOM decides</span> : winners.map((w) => {
            const c = candidates.find((x) => x.id === w.candidate_id);
            return (
              <span key={w.candidate_id} className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[17px] font-extrabold tracking-[-0.01em] text-ink">{candName(candidates, w.candidate_id)}</span>
                {c && <PartyTag party={partyKey(c.party_id)} name={c.party?.name ?? 'Independent'} />}
                {multi && <span className="tabular text-[13px] text-ink-3">{w.pct.toFixed(1)}%</span>}
              </span>
            );
          })}
        </span>
        <span className="shrink-0 text-right">
          <span className="tabular block text-[17px] font-extrabold text-ink">{figure}</span>
          {under && <span className="tabular block text-[13px] text-ink-3">{under}</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 text-green transition-transform group-open:rotate-180" aria-hidden />
        <span className="sr-only">Show all votes</span>
      </summary>
      <div className="pt-1 pb-5"><PositionDetail position={position} pr={pr} candidates={candidates} /></div>
    </details>
  );
}

/** Seats won per party, from the published winners. Listed alphabetically, independents last. */
export function seatsByParty(results: PositionResult[], candidates: CandidateCard[]): Array<{ key: PartyKey; name: string; seats: number }> {
  const m = new Map<string, { key: PartyKey; name: string; seats: number }>();
  for (const c of candidates) {
    const name = c.party?.name ?? 'Independent';
    if (!m.has(name)) m.set(name, { key: partyKey(c.party_id), name, seats: 0 });
  }
  for (const pr of results) for (const r of pr.rows) {
    const c = r.winner ? candidates.find((x) => x.id === r.candidate_id) : undefined;
    if (c) m.get(c.party?.name ?? 'Independent')!.seats += 1;
  }
  return [...m.values()].sort((a, b) => Number(a.key === 'ind') - Number(b.key === 'ind') || a.name.localeCompare(b.name));
}
