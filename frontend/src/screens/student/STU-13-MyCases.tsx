// STU-13 · My cases · /me/cases · P2
// Purpose: follow complaints and recount requests the student filed.
// Permission: signed-in student. API: listMyCases.
import { FileText } from 'lucide-react';
import { Button, PageHeader, Pill, CASE_STEP_LABEL } from '@/components/ui';
import { EmptyState, ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listMyCases } from '@/mock/api';
import { cn, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

export default function MyCases(_: ScreenProps) {
  const q = useApi(() => listMyCases(), []);
  const hasCases = (q.data?.length ?? 0) > 0;
  return (
    <div data-screen="STU-13" className="mx-auto max-w-[720px]">
      <PageHeader title="My cases" sub="Complaints and recount requests you filed." actions={hasCases ? <Button to="/me/cases/new" variant="primary" size="md">File a case</Button> : undefined} />
      <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<EmptyState icon={<FileText />} title="No cases yet" body="Complaints and recount requests you file will show here with their next step." action={<Button to="/me/cases/new" variant="primary" size="lg">File a case</Button>} />}>{(list) => (
        <ul className="overflow-hidden rounded-tile bg-tile">
          {list.map((c, i) => (
            <li key={c.id} className={cn('flex flex-col gap-1.5 px-5 py-4', i > 0 && 'border-t border-hairline')}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[1.0625rem] leading-6 font-extrabold text-ink">{c.type === 'recount' ? 'Recount request' : c.type === 'incident' ? 'Incident' : 'Complaint'} · {c.election_name}{c.position_name ? ` · ${c.position_name}` : ''}</h2>
                <Pill tone={c.step === 'closed' ? 'closed' : 'review'}>{CASE_STEP_LABEL[c.step]}</Pill>
              </div>
              {c.step_due && <p className="text-[0.9375rem] font-bold text-ink">Next step due {fmtDateTime(c.step_due)}</p>}
              {c.outcome && <p className="text-[0.9375rem] font-bold text-ink">{c.outcome}</p>}
              <p className="max-w-[65ch] text-[0.9375rem] text-ink-2">{c.description}</p>
              <p className="text-[0.8125rem] text-ink-3"><span className="tabular font-semibold">{c.reference}</span> · Filed {fmtDateTime(c.created_at)}</p>
            </li>
          ))}
        </ul>
      )}</ScreenState>
    </div>
  );
}
