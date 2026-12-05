// CNS-04 · Hardcopy desk · /console/candidacy/hardcopy · P2
// Purpose: find the pack (type or pick), check three things, mark received. Official candidate + registration approved (BR-36).
// Permission: Candidacy·Manage. API: findByReference, markHardcopyReceived, listApplications (who is still expected).
import { useState, type FormEvent } from 'react';
import { PageHeader, Tile, Button, TextField, Checkbox, Callout, APPLICATION_PILL, ListRow, ListGroup } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { findByReference, markHardcopyReceived, listApplications } from '@/mock/api';
import { fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

type Found = NonNullable<Extract<Awaited<ReturnType<typeof findByReference>>, { ok: true }>['data']>;
const ITEMS = ['Signed COC original', 'Print pack with the QR code', 'CMU ID shown'];
const EXPECTED = ['approved', 'hardcopy_not_received'];

export default function HardcopyDesk(_: ScreenProps) {
  const toast = useToast();
  const [ref, setRef] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>([false, false, false]);
  const [saving, setSaving] = useState(false);
  const list = useApi(() => listApplications(), []);

  const lookup = async (value: string) => {
    setLooking(true); setErr(null); setFound(null); setTicks([false, false, false]);
    const res = await findByReference(value);
    setLooking(false);
    if (res.ok) {
      setFound(res.data);
      requestAnimationFrame(() => { const el = document.getElementById('pack'); el?.scrollIntoView({ block: 'nearest' }); el?.focus({ preventScroll: true }); });
    } else setErr(res.error.message);
  };
  const search = (e: FormEvent) => { e.preventDefault(); if (ref.trim()) void lookup(ref); };
  const nextPack = () => {
    setRef(''); setFound(null); setErr(null);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById('coc-ref')?.focus());
  };
  const receive = async () => {
    if (!found) return;
    setSaving(true);
    const res = await markHardcopyReceived({ reference: found.reference });
    setSaving(false);
    if (!res.ok) { toast({ tone: 'error', title: "That didn't work", body: res.error.message }); return; }
    toast({ tone: 'success', title: 'Official candidate + registration approved', body: `${res.data.name} (${res.data.reference}) is now an official candidate.` });
    const again = await findByReference(found.reference);
    if (again.ok) setFound(again.data);
  };

  const allTicked = ticks.every(Boolean);
  const expected = found && EXPECTED.includes(found.status);
  return (
    <div data-screen="CNS-04">
      <PageHeader eyebrow="Candidacy" title="Hardcopy desk" sub="When a candidate hands in the signed pack: find it, tick three things, record it." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5">
        <div className="flex min-w-0 flex-col gap-4">
          <Tile>
            <form onSubmit={search} className="flex flex-col gap-3 md:flex-row md:items-end">
              <TextField id="coc-ref" label="Reference on the print pack" placeholder="COC-2027-0142" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus autoComplete="off" wrapClassName="md:flex-1" />
              <Button type="submit" size="lg" variant={found ? 'tonal' : 'primary'} loading={looking} loadingText="Finding…" disabled={!ref.trim()}>Find</Button>
            </form>
            {err && <Callout tone="error" className="mt-3">{err}</Callout>}
          </Tile>

          {found && (
            <Tile id="pack" tabIndex={-1} className="scroll-mt-4 outline-none" aria-labelledby="pack-name">
              <h2 id="pack-name" className="text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{found.name}</h2>
              <p className="text-[15px] text-ink-2">{found.position} · {found.party} · {found.election}</p>
              <p className="tabular text-[14px] text-ink-3">{found.reference} · Student ID {found.student_id ?? '—'}</p>
              {found.status === 'official' ? (
                <>
                  <Callout tone="success" className="mt-4" title="Hardcopy received">This candidate is official and registration is approved.</Callout>
                  <Button size="lg" className="mt-4 w-full md:w-auto" onClick={nextPack}>Next pack</Button>
                </>
              ) : expected ? (
                <>
                  <p className="mt-1 text-[14px] text-ink-3">Due {fmtDateTime(found.deadline)} at {found.venue}.</p>
                  <fieldset className="mt-4 border-t border-hairline pt-3 [&_label]:-my-1 [&_label]:flex-1 [&_label]:py-2.5">
                    <legend className="sr-only">Check these three things</legend>
                    <p aria-hidden className="mb-1 text-[14px] font-bold text-ink">Check these three things</p>
                    {ITEMS.map((t, i) => <Checkbox key={t} label={t} checked={ticks[i]} onChange={(v) => setTicks(ticks.map((x, j) => (j === i ? v : x)))} />)}
                  </fieldset>
                  <Button size="lg" className="mt-4 w-full md:w-auto" disabled={!allTicked} loading={saving} loadingText="Saving…" onClick={receive}>Hardcopy received</Button>
                  {!allTicked && <p className="mt-2 text-[14px] text-ink-3">Tick all three items to continue.</p>}
                </>
              ) : (
                <>
                  <Callout tone="warning" className="mt-4" title="Not ready for a hardcopy">This application is {APPLICATION_PILL[found.status].label.toLowerCase()}, so it cannot receive a hardcopy yet.</Callout>
                  <Button variant="tonal" className="mt-4 w-full md:w-auto" onClick={nextPack}>Find another</Button>
                </>
              )}
              <div className="mt-3 border-t border-hairline pt-1">
                <Button variant="text" to={`/console/candidacy/applications/${found.id}`}>{expected ? 'Extend, deny or open the application' : 'Open the application'}</Button>
              </div>
            </Tile>
          )}
        </div>

        <Tile pad="sm" className="md:p-5" aria-labelledby="exp-h">
          <h2 id="exp-h" className="px-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink">Still expected</h2>
          <p className="px-1 text-[13px] text-ink-3">Approved online. Choose a name instead of typing.</p>
          <ScreenState q={list} className="mt-2">{(rows) => {
            const waiting = rows.filter((r) => EXPECTED.includes(r.status));
            if (!waiting.length) return <p className="mt-3 px-1 text-[14px] text-ink-3">Nobody is expected right now.</p>;
            return (
              <ListGroup className="mt-1 px-1">
                {waiting.map((r) => <ListRow className="rounded-none!" key={r.id} label={r.name} sub={`${r.reference}${r.fix_by ? ` · due ${fmtDateTime(r.fix_by)}` : ''}`} onClick={() => { setRef(r.reference); void lookup(r.reference); }} />)}
              </ListGroup>
            );
          }}</ScreenState>
        </Tile>
      </div>
    </div>
  );
}
