// TAL-03 · Certify · /console/tally/certify/:electionId · P1
// Purpose: two-person certification of the count, with watchers present. Certifying does not publish.
// Permission: Tally approve + sensitive "certify"; party watchers get a read-only witness view. API: getCertifyView, certify.
import { useState } from 'react';
import { Download, Eye, Lock, Megaphone } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout } from '@/components/ui';
import { ScreenState, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { StepLine, CheckList, ResultsReport, type Stage } from '@/components/patterns/tally/TallyBits';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { SignOff, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { getCertifyView, certify } from '@/mock/api';
import { Link } from '@/lib/router';
import { fmtTime, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

export default function Certify({ params }: ScreenProps) {
  const id = params.electionId;
  const q = useApi(() => getCertifyView(id), [id]);
  const toast = useToast();
  const [open, setOpen] = useState(false);

  if (q.status === 'error' && q.error.status === 423) {
    return (
      <div data-screen="TAL-03">
        <TallyTabs active="certify" electionId={id} />
        <PageHeader eyebrow="Tally" title="Certify results" />
        <Tile><EmptyState title="Counts are sealed until voting closes." body="Certification opens after the count and checks are done." action={<Button variant="tonal" to="/console/tally/turnout">Watch turnout</Button>} /></Tile>
      </div>
    );
  }

  return (
    <div data-screen="TAL-03">
      <TallyTabs active="certify" electionId={id} />
      <ScreenState q={q}>{(d) => {
        const done = d.done, req = d.required;
        const published = ['scheduled', 'published'].includes(d.version.status);
        const stage: Stage = d.all_certified ? 'publish' : d.blocked ? 'checked' : 'certify';
        const title = d.election.scope_college_id ? 'Certify college results' : 'Certify results';
        const staff = !d.is_witness;
        const next = d.eligible_next;
        const others = next.filter((p) => p.id !== d.me?.id).map((p) => p.name);

        const headline = d.all_certified ? `Certified by ${done} of ${req}${published ? '' : ' · still not public'}` : `Certified by ${done} of ${req}`;
        const sentence = d.version.status === 'published' ? 'These results are public.'
          : d.version.status === 'scheduled' ? `Publication is scheduled for ${fmtDateTime(d.version.publish_at!)}.`
          : d.all_certified ? (staff ? 'Results are final. Ready to publish.' : 'Results are final. They are not public yet.')
          : d.blocked ? 'Checks must pass first. No one can override a failed check.'
          : !staff ? 'You will see each approval here as it happens.'
          : d.already_certified ? 'You already certified. A different approver must certify next.'
          : d.can_certify ? (done === req - 1 ? 'Everything checks out. Your approval is the last one.' : 'Everything checks out. Read the results, then certify.')
          : 'Your role can read these results but cannot certify them.';

        const slots = Array.from({ length: req }, (_, i) => {
          const a = d.approvals[i];
          if (a) return { done: true, title: `${a.name}${a.title ? ` · ${a.title}` : ''}`, note: `Certified at ${fmtTime(a.at)}` };
          let note: string;
          if (d.blocked) note = 'Blocked until the checks pass';
          else if (i > done) note = 'A different person must give this approval';
          else if (d.can_certify) note = others.length ? `You can certify now. ${orList(others)} can too.` : 'Only you can give this approval.';
          else note = next.length ? `Can certify next: ${orList(next.map((p) => p.name))}` : 'Nobody else holds the Certify permission. Ask the System Admin to grant it in Roles.';
          return { done: false, title: `Approver ${i + 1}: waiting`, note };
        });

        const doCertify = async () => {
          const r = await certify(id);
          if (!r.ok) return r.error.message;
          toast({ title: r.data.done >= r.data.required ? `Certified by ${r.data.done} of ${r.data.required}` : `Your approval is recorded · ${r.data.done} of ${r.data.required}`, body: 'The results are still not public.', tone: 'success' });
          return true;
        };

        return (
          <>
            <PageHeader eyebrow={`Tally · ${d.election.name}`} title={title} />
            <StepLine current={stage} done={d.version.status === 'published'} />
            {d.is_witness && (
              <Callout tone="info" className="mb-4" icon={<Eye />} title="You are watching as a witness">This view is read-only. You can see the checks, the results and who certified. You can't certify or publish.</Callout>
            )}
            {d.blocked && (
              <Callout tone="error" className="mb-4" title="Certification is blocked">
                {d.version.checks.find((c) => !c.passed)?.detail}. There is no override.
                {d.incident_ref && <span className="block">{d.incident_id ? <Link to={`/console/records/cases/${d.incident_id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Open incident {d.incident_ref}</Link> : <>Incident {d.incident_ref} was opened.</>}</span>}
              </Callout>
            )}
            <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div className="grid gap-3 md:gap-4">
                <Tile aria-labelledby="cert-state" data-region="certification">
                  <h2 id="cert-state" className="text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{headline}</h2>
                  <p className="mt-1 text-[15px] text-ink-2">{sentence}</p>
                  <SignOff label="Approvals" slots={slots} className="mt-3 border-t border-hairline" />
                  {d.can_certify && (
                    <div className="border-t border-hairline pt-4">
                      <p className="mb-3 text-[14px] text-ink-2">Certifying records your name and the watchers present. <b>It cannot be undone.</b> Results stay private until someone publishes them. We email you a code to confirm.</p>
                      <Button full size="lg" icon={<Lock className="size-[18px]" />} onClick={() => setOpen(true)}>Certify as approver {done + 1} of {req}</Button>
                    </div>
                  )}
                  {staff && d.all_certified && !published && (
                    <div className="border-t border-hairline pt-4">
                      {d.can_publish
                        ? <Button full size="lg" icon={<Megaphone className="size-[18px]" />} to={`/console/tally/publish/${id}`}>Go to publish</Button>
                        : <p className="text-[14px] text-ink-2">Publishing is done by {orList(d.publishers.map((p) => p.name))}.</p>}
                    </div>
                  )}
                  {staff && published && d.can_publish && <Button className="mt-3" variant="tonal" to={`/console/tally/publish/${id}`}>Open publication</Button>}
                  <div className="mt-4 border-t border-hairline pt-3 text-[14px] text-ink-3">
                    <h3 className="font-semibold">Watchers present: {d.watchers.length}</h3>
                    <ul>{d.watchers.map((w) => <li key={w.id}>{w.name} · {w.party_name}</li>)}</ul>
                  </div>
                </Tile>
                <Tile>
                  <TileHeader title="Automatic checks" className="mb-1" />
                  <CheckList checks={d.version.checks} noLinks={d.is_witness} />
                </Tile>
              </div>
              <Tile>
                <TileHeader title="Results to certify" sub="Not public until published" action={staff && <Button variant="text" icon={<Download className="size-4" />} onClick={() => toast({ title: 'Results report', body: 'The real system downloads the signed PDF here. This demo creates no file.', tone: 'info' })}>PDF report</Button>} />
                <ResultsReport positions={d.positions} />
              </Tile>
            </div>
            <ConfirmDialog open={open} onClose={() => setOpen(false)} sensitive title={`Certify as approver ${done + 1} of ${req}?`}
              body={`You certify the ${d.election.short_name} results. Your name and ${d.watchers.length} watchers present are recorded. It cannot be undone, and the results stay private until published.`}
              confirmLabel="Certify" confirmingLabel="Certifying" onConfirm={doCertify} />
          </>
        );
      }}</ScreenState>
    </div>
  );
}
