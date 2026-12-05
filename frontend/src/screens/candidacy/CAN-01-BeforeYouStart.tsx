// CAN-01 · Before you start · /me/candidacy/start · P1
// Purpose: show the deadline and the next step first, then what to prepare. Permission: signed-in student. API: getMyApplication (requirements, dates).
import { Check } from 'lucide-react';
import { PageHeader, Tile, Button } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { FilingGate, STEP_NAMES, stepPath } from '@/components/patterns/candidacy/Wizard';
import { Link } from '@/lib/router';
import { cn, fmtDateTime, fmtDay, fmtDuration } from '@/lib/format';
import { useNow } from '@/mock/api';

const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

/** "4 days left"; hours and minutes on the last day. */
const timeLeft = (ms: number) => { const days = Math.floor(ms / 86_400_000); return days >= 1 ? `${days} ${days === 1 ? 'day' : 'days'} left` : `${fmtDuration(ms)} left`; };

export default function BeforeYouStart() {
  const now = useNow(60_000);
  const toast = useToast();
  return (
    <div data-screen="CAN-01" className="mx-auto max-w-[720px] lg:max-w-[980px]">
      <PageHeader eyebrow="SSC Election 2027 · Certificate of candidacy" title="Before you start" sub="Filing takes about 15 minutes once your documents are ready." />
      <FilingGate>
        {(d) => {
          const closes = d.filing_closes ? new Date(d.filing_closes) : null;
          const resume = d.application?.status === 'draft' ? d.application.draft_step ?? 1 : 0;
          const uploaded = (id: string) => (d.application?.documents.find((x) => x.requirement_id === id)?.status ?? 'missing') !== 'missing';
          const have = d.requirements.filter((r) => uploaded(r.id)).length;
          return (
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-6">
              <Tile className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
                <div>
                  {closes ? (<>
                    <p className="tabular text-[1.5rem] leading-7 font-extrabold tracking-[-0.02em] text-ink">{timeLeft(closes.getTime() - now.getTime())}</p>
                    <p className="text-[0.9375rem] text-ink-2">Filing closes {fmtDateTime(closes)}.</p>
                  </>) : <p className="font-bold text-ink">Filing is open.</p>}
                </div>
                <Button size="lg" full arrow to={stepPath(resume || 1)}>{resume ? `Continue filing (step ${resume} of 5)` : 'Start filing'}</Button>
                {resume > 0 && <p className="text-[0.875rem] text-ink-3">You stopped at: {STEP_NAMES[resume - 1]}. Your work is saved.</p>}
              </Tile>

              <Tile className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                <h2 className="text-[1.125rem] font-extrabold text-ink">Documents to have ready</h2>
                <p className="text-[0.875rem] text-ink-3">PDF, JPG or PNG, up to 5 MB each.{have > 0 ? ` ${have} of ${d.requirements.length} already uploaded.` : ''}</p>
                <ul className="mt-1 divide-y divide-hairline">
                  {d.requirements.map((r) => (
                    <li key={r.id} className="flex items-start gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-ink">{r.name}</p>
                        <p className="text-[0.875rem] text-ink-3">{r.explain}</p>
                        {r.has_template && <button type="button" className={textLink} aria-label={`Download template: ${r.name}`} onClick={() => toast({ title: 'Template downloaded', body: `${r.name} (demo)`, tone: 'info' })}>Download template</button>}
                      </div>
                      {uploaded(r.id) && <p className="flex shrink-0 items-center gap-1 text-[0.8125rem] font-bold text-green"><Check className="size-4" aria-hidden />Uploaded</p>}
                    </li>
                  ))}
                </ul>
              </Tile>

              <div className={cn('px-1 lg:col-start-1 lg:row-start-2')}>
                <Link to="/guide" className={textLink}>Read the filing guide: rules and dates</Link>
                <p className="text-[0.8125rem] text-ink-3">ELECOM uses your documents only to check your application. Contact details are shown to ELECOM, never to the public. Filing opened {fmtDay(d.filing_opens ?? '')}.</p>
              </div>
            </div>
          );
        }}
      </FilingGate>
    </div>
  );
}
