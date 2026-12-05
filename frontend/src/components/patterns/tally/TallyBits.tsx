// Shared bits for the tally screens: step line, checks list, results report.
import { Check, CircleCheck, CircleX, Flag } from 'lucide-react';
import { Link } from '@/lib/router';
import { PARTY_STYLE, partyKey } from '@/components/ui';
import { Disclosure } from '@/components/patterns/records/bits';
import { cn, fmtNumber, fmtPct } from '@/lib/format';
import type { CheckRow, CanvassRow } from '@/mock/api';

export type Stage = 'closed' | 'counted' | 'checked' | 'certify' | 'publish';
const STAGES: Array<{ key: Stage; label: string }> = [
  { key: 'closed', label: 'Closed' }, { key: 'counted', label: 'Counted' }, { key: 'checked', label: 'Checked' }, { key: 'certify', label: 'Certify' }, { key: 'publish', label: 'Publish' },
];

/** Where the election is. Plain numbered steps (not buttons); phones get one line of text. */
export function StepLine({ current, done, className }: { current: Stage; done?: boolean; className?: string }) {
  const idx = done ? STAGES.length : STAGES.findIndex((s) => s.key === current);
  return (
    <div className={cn('mb-4', className)}>
      <p className="text-[14px] text-ink-3-grey sm:hidden">{done ? 'All 5 steps are done' : <>Step {idx + 1} of 5: <b className="text-ink">{STAGES[idx].label}</b></>}</p>
      <ol aria-label="Progress" className="hidden flex-wrap gap-x-6 gap-y-1 sm:flex">
        {STAGES.map((s, i) => (
          <li key={s.key} aria-current={i === idx ? 'step' : undefined}
            className={cn('inline-flex items-center gap-1.5 text-[14px]', i === idx ? 'font-extrabold text-ink' : 'font-medium text-ink-3-grey')}>
            {i < idx ? <><Check className="size-4 text-green" aria-hidden /><span className="sr-only">Done: </span></> : <span className="tabular">{i + 1}.</span>}{s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

function CheckItem({ c, noLinks }: { c: CheckRow; noLinks?: boolean }) {
  const Icon = !c.passed ? CircleX : c.flag ? Flag : CircleCheck;
  return (
    <li className="flex gap-3 py-2.5">
      <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', !c.passed ? 'text-danger-fg' : c.flag ? 'text-wait-fg' : 'text-green')} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold text-ink">
          {c.label}
          <span className={cn('font-semibold', !c.passed ? 'text-danger-fg' : c.flag ? 'text-wait-fg' : 'sr-only')}> · {!c.passed ? 'Failed' : c.flag ? 'Needs a decision' : 'Passed'}</span>
        </p>
        <p className={cn('tabular text-[14px]', c.passed ? 'text-ink-3' : 'font-semibold text-danger-fg')}>{c.detail}</p>
        {c.link && c.flag && !noLinks && <Link to={c.link} className="inline-flex min-h-11 items-center text-[14px] font-bold text-green underline underline-offset-4">Open Ties</Link>}
      </div>
    </li>
  );
}

/** Automatic checks. Failures and flags stay open; passed checks fold into one line. */
export function CheckList({ checks, noLinks, openPassed }: { checks: CheckRow[]; noLinks?: boolean; openPassed?: boolean }) {
  const attention = checks.filter((c) => !c.passed || c.flag).sort((a, b) => Number(a.passed) - Number(b.passed));
  const fine = checks.filter((c) => c.passed && !c.flag);
  return (
    <div>
      {attention.length > 0 && <ul className="divide-y divide-hairline">{attention.map((c) => <CheckItem key={c.key} c={c} noLinks={noLinks} />)}</ul>}
      {fine.length > 0 && (
        <Disclosure defaultOpen={openPassed} summary={`${fine.length} ${fine.length === 1 ? 'check' : 'checks'} passed`}>
          <ul className="divide-y divide-hairline">{fine.map((c) => <CheckItem key={c.key} c={c} />)}</ul>
        </Disclosure>
      )}
    </div>
  );
}

function Race({ p }: { p: CanvassRow }) {
  const tie = p.result.tie;
  const cands = p.rows.filter((r) => r.kind === 'candidate');
  const others = p.rows.filter((r) => r.kind !== 'candidate' && r.kind !== 'blank');
  const rows = [...cands, ...others].sort((a, b) => b.votes - a.votes);
  const note = tie && !tie.resolved ? 'Tie: ELECOM decides'
    : tie?.resolved ? 'Tie resolved'
    : p.result.uncontested || (cands.length === 1 && !others.length) ? 'Uncontested'
    : p.result.margin !== undefined ? `Won by ${fmtNumber(p.result.margin)}` : null;
  return (
    <div data-position={p.position.id} className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-[15px] font-extrabold text-ink">{p.position.name}</h3>
        {note && <p className={cn('tabular text-[13px] font-semibold', tie && !tie.resolved ? 'text-wait-fg' : 'text-ink-3')}>{note}</p>}
      </div>
      <table className="mt-1 w-full table-fixed text-left text-[14px]">
        <caption className="sr-only">Votes for {p.position.name}</caption>
        <colgroup><col /><col className="w-[68px]" /><col className="w-[58px]" /></colgroup>
        <thead className="sr-only"><tr><th>Candidate</th><th>Votes</th><th>Percent</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.candidate?.id ?? `${r.kind}-${i}`} className="border-t border-hairline">
              <td className="py-2 pr-2 align-top">
                <span className={cn('block break-words', r.winner ? 'font-extrabold text-ink' : 'font-medium text-ink-2')}>
                  {r.candidate?.name ?? (r.kind === 'yes' ? 'Yes' : 'No')}{r.winner && <span className="text-green"> · Winner</span>}
                </span>
                {r.candidate?.party_name && (
                  <span className="flex items-center gap-1.5 text-[13px] text-ink-3">
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: PARTY_STYLE[partyKey(r.candidate.party_id)].dot }} />{r.candidate.party_name}
                  </span>
                )}
              </td>
              <td className={cn('tabular w-[68px] py-2 pr-2 text-right align-top', r.winner ? 'font-extrabold text-ink' : 'text-ink-2')}>{fmtNumber(r.votes)}</td>
              <td className="tabular w-[56px] py-2 text-right align-top text-ink-3">{fmtPct(r.pct)}</td>
            </tr>
          ))}
          <tr className="border-t border-hairline">
            <td className="py-2 pr-2 text-ink-3">Blank</td>
            <td className="tabular py-2 pr-2 text-right text-ink-3">{fmtNumber(p.result.blank_votes)}</td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Every position with every number, readable at any width. Councilor races fold away unless tied. */
export function ResultsReport({ positions }: { positions: CanvassRow[] }) {
  const universityWide = positions.some((p) => !p.position.college_id);
  const main = universityWide ? positions.filter((p) => !p.position.college_id) : positions;
  const councilors = universityWide ? positions.filter((p) => p.position.college_id) : [];
  const tied = councilors.filter((p) => p.result.tie);
  const rest = councilors.filter((p) => !p.result.tie);
  const grid = 'grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2';
  return (
    <div>
      <div className={grid}>{[...tied, ...main].map((p) => <Race key={p.position.id} p={p} />)}</div>
      {rest.length > 0 && (
        <Disclosure className="mt-5 border-t border-hairline pt-2" summary={`Show ${rest.length} more college councilor races`}>
          <div className={cn(grid, 'pt-2')}>{rest.map((p) => <Race key={p.position.id} p={p} />)}</div>
        </Disclosure>
      )}
    </div>
  );
}
