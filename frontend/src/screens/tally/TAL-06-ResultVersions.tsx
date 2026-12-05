// TAL-06 · Result versions · /console/tally/versions/:electionId · P3
// Purpose: see every published version of the results and why one replaced another; publish a correction.
// Permission: Tally view (correction needs sensitive "publish"). API: listResultVersions, publishCorrection.
import { useState } from 'react';
import { History } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Pill, RESULT_PILL, TextArea, SelectField } from '@/components/ui';
import { ScreenState, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { listResultVersions, publishCorrection, listElections } from '@/mock/api';
import { cn, fmtDateTime, fmtNumber } from '@/lib/format';
import { Link, navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function ResultVersions({ params }: ScreenProps) {
  const id = params.electionId;
  const q = useApi(() => listResultVersions(id), [id]);
  const els = useApi(() => listElections(), []);
  const toast = useToast();
  const [writing, setWriting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const next = () => {
    if (reason.trim().length < 10) { setErr('Explain the correction in a sentence.'); return; }
    setErr(null); setConfirm(true);
  };

  return (
    <div data-screen="TAL-06">
      <TallyTabs active="versions" electionId={id} />
      <PageHeader eyebrow="Tally" title="Result versions" sub="A correction never overwrites the record. The older version stays, with the reason it was replaced." />
      {els.status === 'ready' && (
        <SelectField wrapClassName="mb-4 max-w-sm" label="Election" value={id} onChange={(e) => { setWriting(false); setReason(''); navigate(`/console/tally/versions/${e.target.value}`); }}>
          {els.data.filter((e) => e.event_id !== null || e.id === 'el-ssc-2026').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </SelectField>
      )}
      <ScreenState q={q} empty={(d) => d.versions.length === 0} emptyView={<Tile><EmptyState icon={<History />} title="No results yet" body="Versions appear here after the first count is published." /></Tile>}>{(d) => {
        const current = d.versions.find((v) => v.status === 'published');
        return (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            <Tile>
              <ol className="divide-y divide-hairline">
                {d.versions.map((v) => {
                  const isCurrent = v === current;
                  return (
                    <li key={v.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className={cn('text-[18px] font-extrabold tracking-[-0.02em]', v.status === 'superseded' ? 'text-ink-3' : 'text-ink')}>Version {v.version}</h2>
                        {v.status !== 'superseded' && <Pill tone={RESULT_PILL[v.status].tone}>{isCurrent ? 'Current' : RESULT_PILL[v.status].label}</Pill>}
                        {v.status === 'superseded' && <span className="text-[14px] font-semibold text-ink-3">Replaced</span>}
                      </div>
                      <p className="tabular mt-0.5 text-[14px] text-ink-3">
                        {v.published_at ? `Published ${fmtDateTime(v.published_at)}` : 'Not published'}
                        {(v.published_at || d.counting) && ` · ${fmtNumber(v.turnout.voted)} of ${fmtNumber(v.turnout.eligible)} voted`}
                      </p>
                      {(v.published_at || v.status === 'superseded') && (
                        <p className="mt-2 text-[15px] text-ink-2"><b className="text-ink">{v.status === 'superseded' ? 'Replaced because: ' : 'Note: '}</b>{v.reason}</p>
                      )}
                      {!v.published_at && <p className="mt-2 text-[15px] text-ink-2">{d.counting ? 'The count is not public yet.' : 'Counts are sealed until voting closes.'}</p>}
                    </li>
                  );
                })}
              </ol>
              {current && <p className="mt-3 border-t border-hairline pt-1"><Link to="/results" className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">See what the public sees</Link></p>}
            </Tile>

            {d.can_correct && (d.can_publish ? (
              <Tile>
                <TileHeader title="Something wrong in the published results?" sub="Publishing a correction replaces the current version and posts a public notice." className={writing ? undefined : 'mb-3'} />
                {writing ? (
                  <>
                    <TextArea label="Reason for the correction" helper="Shown publicly with the new version." value={reason} onChange={(e) => setReason(e.target.value)} error={err} autoFocus />
                    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
                      <Button variant="secondary" className="bg-field" onClick={() => { setWriting(false); setErr(null); }}>Cancel</Button>
                      <Button onClick={next}>Review and publish</Button>
                    </div>
                  </>
                ) : <Button variant="tonal" className="w-full sm:w-auto" onClick={() => setWriting(true)}>Publish a correction</Button>}
              </Tile>
            ) : (
              <p className="text-[14px] text-ink-3-grey">Only {orList(d.publishers.map((p) => p.name))} can publish a correction.</p>
            ))}

            <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} sensitive tone="destructive" title={`Publish corrected ${d.election.short_name} results?`}
              body={`Version ${current?.version ?? 1} is marked replaced, version ${(current?.version ?? 1) + 1} becomes public and a News notice is posted. Reason: ${reason.trim()}`}
              confirmLabel="Publish correction"
              onConfirm={async () => {
                const r = await publishCorrection({ election_id: id, reason });
                if (!r.ok) return r.error.message;
                toast({ title: `Version ${r.data.version} is live`, body: 'The earlier version is marked replaced.', tone: 'success' });
                setReason(''); setWriting(false); return true;
              }} />
          </div>
        );
      }}</ScreenState>
    </div>
  );
}
