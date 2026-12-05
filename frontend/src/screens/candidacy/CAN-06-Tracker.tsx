// CAN-06 · Candidacy tracker · /me/candidacy · P1 (ref 25)
// Purpose: candidate home after filing: what is needed now first, then progress. Permission: signed-in student. API: getMyApplication.
import type { ReactNode } from 'react';
import { Download, FilePlus2 } from 'lucide-react';
import { Button, HeroTile, ListGroup, ListRow, PageHeader, PartyTag, Tile, partyKey } from '@/components/ui';
import { EmptyState, ScreenState, Timeline, useToast, type TimelineStep } from '@/components/patterns';
import { stepPath, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtDateTime, fmtDay } from '@/lib/format';
import { getMyApplication, switchToIndependent } from '@/mock/api';

const h2 = 'text-[1.0625rem] font-extrabold text-ink';
const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

function steps(d: MyApp): TimelineStep[] {
  const a = d.application!;
  const s = a.status;
  const due = d.hardcopy_due ? fmtDateTime(d.hardcopy_due) : '';
  const lastApproval = a.approvals.length ? fmtDay(a.approvals[a.approvals.length - 1].at) : undefined;
  const filedOn = a.filed_at ? fmtDay(a.filed_at) : undefined;
  const rank: Record<string, number> = { filed: 1, under_review: 1, needs_fixing: 1, not_fixed: 1, denied: 2, approved: 3, hardcopy_not_received: 3, official: 4, withdrawn: 0, disqualified: 4 };
  const at = rank[s] ?? 0;
  const mk = (i: number, title: string, sub: string, date?: string): TimelineStep => ({ title, sub, date, state: i < at ? 'done' : i === at ? 'current' : 'todo' });
  const out = [
    mk(0, 'Filed', 'We received your application.', filedOn),
    mk(1, 'Under review', 'ELECOM checks your documents.'),
    mk(2, 'Approved', 'Documents accepted online.', at > 2 ? lastApproval : undefined),
    mk(3, 'Hardcopy submitted', `Bring it to ELECOM${due ? ` by ${due}` : ''}.`),
    mk(4, 'Official candidate', 'Your name goes on the ballot.'),
  ];
  if (s === 'official') out.forEach((o, i) => (out[i] = { ...o, state: 'done' }));
  if (s === 'needs_fixing') out[1] = { ...out[1], title: 'Needs fixing', sub: 'Replace the flagged document.', state: 'warn' };
  if (s === 'not_fixed') out[1] = { ...out[1], title: 'Not fixed', sub: 'The fix deadline passed.', state: 'problem' };
  if (s === 'denied') out[2] = { ...out[2], title: 'Denied', sub: 'ELECOM denied this application.', state: 'problem' };
  if (s === 'hardcopy_not_received') out[3] = { ...out[3], title: 'Hardcopy not received', sub: 'The deadline passed.', state: 'problem' };
  return out;
}

/** The one thing that matters now: same place and shape in every state. */
function Now({ tone = 'plain', title, children, action }: { tone?: 'plain' | 'warn' | 'problem'; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cn('rounded-tile p-5 md:p-6', tone === 'warn' ? 'bg-warn-bg text-warn-fg' : tone === 'problem' ? 'bg-danger-bg text-danger-fg' : 'bg-tile text-ink-2')}>
      <h2 className={cn('text-[1.375rem] leading-7 font-extrabold tracking-[-0.02em]', tone === 'plain' && 'text-ink')}>{title}</h2>
      {children && <div className="mt-1.5 text-[0.9375rem]">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}

function Tracker({ d }: { d: MyApp }) {
  const toast = useToast();
  const a = d.application;
  if (!a || a.status === 'draft') {
    return (
      <Tile pad="lg" className="mx-auto max-w-[640px]"><EmptyState icon={<FilePlus2 />} title={a ? 'Your draft is saved' : "You haven't filed yet"}
        body={d.filing_open ? (a ? `Pick up at step ${a.draft_step ?? 1} of 5.` : 'File for a position in about 15 minutes.') : 'Filing is closed. You can no longer start an application.'}
        action={d.filing_open ? <Button to={a ? stepPath(a.draft_step ?? 1) : '/me/candidacy/start'} size="lg" arrow>{a ? 'Continue filing' : 'Start filing'}</Button> : undefined} /></Tile>
    );
  }
  const flagged = a.documents.filter((x) => x.status === 'needs_fixing');
  const reqName = (id: string) => (id === 'doc-cor' ? 'COR' : d.requirements.find((r) => r.id === id)?.name ?? id);
  const side = a.status === 'withdrawn' || a.status === 'disqualified';
  const due = d.hardcopy_due ? fmtDateTime(d.hardcopy_due) : 'the deadline';
  const fixBy = a.fix_by ? fmtDateTime(a.fix_by) : 'the deadline';

  let now: ReactNode;
  if (a.status === 'approved') now = (
    <HeroTile>
      <h2 className="text-[1.625rem] leading-8 font-extrabold tracking-[-0.03em]">Bring your hardcopy to ELECOM by {due}</h2>
      <p className="mt-2 mb-4 text-[0.9375rem] text-white/90">Approved online. Submit your hardcopy at the ELECOM Office, Student Center, Room 2. Bring the printed pack and your CMU ID.</p>
      <Button variant="onHero" size="lg" full icon={<Download className="size-5" />} onClick={() => toast({ title: 'Print pack downloaded', body: 'Demo: no file is created.', tone: 'success' })}>Download print pack</Button>
    </HeroTile>
  );
  else if (a.status === 'official') now = (
    <HeroTile>
      <h2 className="text-[1.625rem] leading-8 font-extrabold tracking-[-0.03em]">You're an official candidate</h2>
      <p className="mt-2 mb-4 text-[0.9375rem] text-white/90">Your name goes on the ballot. Add campaign materials for voters to see.</p>
      <Button variant="onHero" size="lg" full to="/me/candidacy/materials">Add campaign materials</Button>
    </HeroTile>
  );
  else if (a.status === 'needs_fixing') now = (
    <Now tone="warn" title="Needs fixing" action={<Button to="/me/candidacy/fix" size="lg" full arrow>Fix now</Button>}>
      <ul className="flex flex-col gap-2">{flagged.map((f) => <li key={f.requirement_id}><p className="font-extrabold">{reqName(f.requirement_id)} · fix by {fixBy}</p><p>{f.note}</p></li>)}</ul>
    </Now>
  );
  else if (a.status === 'filed') now = <Now title="Filed (not yet approved)">ELECOM has your application and will start reviewing it. Filing is not approval. Nothing to do right now.</Now>;
  else if (a.status === 'under_review') now = <Now title="Under review">ELECOM is checking your documents{a.approvals.length ? ` (${a.approvals.length} of 2 approvals)` : ''}. Nothing to do right now. We'll tell you if anything needs fixing.</Now>;
  else if (a.status === 'denied') now = <Now tone="problem" title="Denied">{a.denial_reason ?? 'ELECOM denied this application.'} You can still contact ELECOM at the Student Center, Room 2.</Now>;
  else if (a.status === 'not_fixed') now = <Now tone="problem" title="Not fixed">The fix deadline passed without a new document. Contact ELECOM at the Student Center, Room 2.</Now>;
  else if (a.status === 'hardcopy_not_received') now = <Now tone="problem" title="Hardcopy not received">ELECOM did not receive your hardcopy by the deadline. Ask ELECOM if they can extend it.</Now>;
  else if (a.status === 'withdrawn') now = <Now title="Withdrawn">You withdrew your application. {d.ballot_locked ? 'Your name stays on the ballot with a notice.' : d.filing_open ? 'You can file again before filing closes.' : 'Filing is closed, so you can no longer file again.'}</Now>;
  else now = <Now tone="problem" title="Disqualified">ELECOM disqualified this candidacy. Your name stays on the ballot with a notice. See your messages for details.</Now>;

  // the block at the top already shows the fix note or the denial reason
  const shownAbove = [...(a.status === 'needs_fixing' ? flagged.map((f) => f.note) : []), a.status === 'denied' ? a.denial_reason : undefined];
  const messages = d.messages.filter((m) => !shownAbove.includes(m.text));

  const canWithdraw = !['withdrawn', 'disqualified', 'denied'].includes(a.status);
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5">
      <div className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-1">
        {now}
        {a.party_id && a.slate_status === 'declined' && !side && (
          <Now tone="warn" title={`${d.party?.name ?? 'Your party'} declined your slate spot`}
            action={d.filing_open ? <Button variant="tonal" onClick={async () => { const r = await switchToIndependent(); toast({ title: r.ok ? 'You are now filing as Independent' : r.error.message, tone: r.ok ? 'success' : 'error' }); }}>Switch to Independent</Button> : undefined}>
            {d.filing_open ? 'You can switch to Independent until filing closes.' : 'Filing is closed. Contact ELECOM if you have questions.'}
          </Now>
        )}
        {a.party_id && a.slate_status === 'waiting' && !side && <p className="px-1 text-[0.9375rem] text-ink-2"><b className="text-ink">Slate: Waiting for party.</b> {d.party?.name} still has to confirm you.</p>}
        {(messages.length > 0 || d.messages.length === 0) && (
          <Tile>
            <h2 className={h2}>Messages from ELECOM</h2>
            {messages.length
              ? <ul className="divide-y divide-hairline">{messages.map((m, i) => <li key={i} className="py-2.5 text-[0.9375rem] text-ink-2">{m.text}<span className="block text-[0.8125rem] text-ink-3">{fmtDay(m.at)}</span></li>)}</ul>
              : <p className="mt-1 text-[0.875rem] text-ink-3">No messages yet.</p>}
          </Tile>
        )}
      </div>
      {!side && (
        <Tile className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className={cn(h2, 'mb-3')}>Progress</h2>
          <Timeline steps={steps(d)} />
        </Tile>
      )}
      {canWithdraw && (
        <div className="flex flex-col gap-1 lg:col-start-1 lg:row-start-2">
          <Tile pad="sm"><ListGroup><ListRow label="Campaign materials" sub="Posters and videos for voters" to="/me/candidacy/materials" /></ListGroup></Tile>
          <Link to="/me/candidacy/withdraw" className={cn(textLink, 'self-start px-1')}>Withdraw my candidacy</Link>
        </div>
      )}
    </div>
  );
}

export default function CandidacyTracker() {
  const q = useApi(() => getMyApplication(), []);
  const d = q.data;
  const a = d?.application;
  const filed = !!a && a.status !== 'draft';
  return (
    <div data-screen="CAN-06" className="mx-auto max-w-[720px] lg:max-w-[1040px]">
      <PageHeader eyebrow={filed ? a!.reference : 'SSC Election 2027'} title="Your candidacy"
        sub={filed && d ? <span className="flex flex-wrap items-center gap-x-3"><span>{d.election.short_name} {d.position?.name}</span><PartyTag party={partyKey(a!.party_id)} name={d.party?.name ?? 'Independent'} /></span> : undefined} />
      <ScreenState q={q}>{(data) => <Tracker d={data} />}</ScreenState>
    </div>
  );
}
