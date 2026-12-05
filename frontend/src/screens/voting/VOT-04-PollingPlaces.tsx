// VOT-04 · Polling places and officers · /console/voting/polling-places · P3
// Purpose: the 10 places, their officers and kiosks. Feeds the readiness item "Every polling place has an officer".
// One list; places without an officer come first. Officers are changed inside a place's dialog.
// Permission: Voting · Manage. API: getPollingPlaces, assignOfficer, removeOfficer.
import { useState } from 'react';
import { ChevronRight, CircleAlert, MapPin } from 'lucide-react';
import { Button, PageHeader, SelectField, Tile } from '@/components/ui';
import { Dialog, EmptyState, ScreenState, useToast } from '@/components/patterns';
import { useStable } from '@/components/patterns/voting/ReasonedAction';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtNumber } from '@/lib/format';
import { assignOfficer, getPollingPlaces, removeOfficer, type PollingPlaceRow } from '@/mock/api';

type Data = { places: PollingPlaceRow[]; assigned: number; candidates: Array<{ id: string; name: string; title: string; college_id: string | null }> };

export default function PollingPlaces() {
  const q = useApi(() => getPollingPlaces(), []);
  return (
    <div data-screen="VOT-04">
      <Link to="/console/voting/readiness" className="mb-1 inline-flex min-h-11 items-center rounded-lg text-[15px] font-bold text-green">Voting readiness</Link>
      <PageHeader eyebrow="Voting" title="Polling places" sub="Every college has one place, and each needs an officer before voting opens." />
      <ScreenState q={q} empty={(d) => d.places.length === 0} emptyView={<Tile><EmptyState icon={<MapPin />} title="No polling places yet" body="Places appear here once colleges are set up." /></Tile>}>
        {(d) => <Body d={d} />}
      </ScreenState>
    </div>
  );
}

// Desktop columns: place, officers, kiosks, voters, action.
const COLS = 'lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,1.6fr)_80px_96px] lg:items-center lg:gap-4';

function Body({ d }: { d: Data }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const close = useStable(() => setOpenId(null));
  const place = d.places.find((p) => p.college_id === openId) ?? null;
  const missing = d.places.filter((p) => !p.assigned);
  const staffed = d.places.filter((p) => p.assigned);

  const group = (title: string, rows: PollingPlaceRow[], warn?: boolean) => rows.length > 0 && (
    <section aria-label={title}>
      <h3 className="mb-2 flex items-center gap-2 text-[15px] font-bold text-ink">{warn && <CircleAlert className="size-5 text-wait-fg" aria-hidden />}{title} ({rows.length})</h3>
      <Tile pad="none" className="overflow-hidden">
        <div className={cn('hidden border-b border-hairline px-5 py-2 text-[13px] font-semibold text-ink-3', COLS)} aria-hidden>
          <span>Place</span><span>Officers</span><span>Kiosks</span><span className="text-right">Voters</span><span />
        </div>
        <ul className="divide-y divide-hairline">
          {rows.map((p) => (
            <li key={p.college_id}>
              <button type="button" onClick={() => setOpenId(p.college_id)} className={cn('press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-field md:px-5', COLS)}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold text-ink">{p.place}</span>
                  <span className="tabular block text-[13px] text-ink-3 lg:hidden">{p.officers.length ? p.officers.map((o) => o.name).join(', ') : 'No officer yet'} · {fmtNumber(p.voters)} voters</span>
                </span>
                <span className={cn('hidden text-[15px] font-semibold lg:block', p.officers.length ? 'text-ink' : 'text-wait-fg')}>{p.officers.length ? p.officers.map((o) => o.name).join(', ') : 'No officer yet'}</span>
                <span className="hidden text-[14px] text-ink-3 lg:block">{p.kiosks.length ? p.kiosks.join(', ') : 'Set up on voting morning'}</span>
                <span className="tabular hidden text-right text-[14px] text-ink-2 lg:block">{fmtNumber(p.voters)}</span>
                <span className="flex shrink-0 items-center justify-end gap-1 text-[14px] font-bold text-green"><span className="max-sm:sr-only">{p.officers.length ? 'Change' : 'Assign'}</span><ChevronRight className="size-4" aria-hidden /></span>
              </button>
            </li>
          ))}
        </ul>
      </Tile>
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-[24px] leading-7 font-extrabold tracking-[-0.03em] text-ink" aria-live="polite">
          {missing.length ? `${missing.length} ${missing.length === 1 ? 'place needs' : 'places need'} an officer` : 'Every place has an officer'}
        </h2>
        <p className="tabular text-[15px] text-ink-3-grey">{d.assigned} of {d.places.length} places have an officer</p>
      </div>
      {group('Needs an officer', missing, true)}
      {group('Has an officer', staffed)}
      {place && <PlaceDialog key={place.college_id} place={place} candidates={d.candidates} onClose={close} />}
    </div>
  );
}

function PlaceDialog({ place, candidates, onClose }: { place: PollingPlaceRow; candidates: Data['candidates']; onClose: () => void }) {
  const toast = useToast();
  const [person, setPerson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<{ id: string | null; name: string } | null>(null);
  const options = candidates.filter((c) => !c.college_id || c.college_id === place.college_id);

  const assign = async () => {
    if (!person) { setError('Choose a person.'); return; }
    setBusy(true); setError(null);
    const r = await assignOfficer({ college_id: place.college_id, person_id: person });
    setBusy(false);
    if (!r.ok) { setError(r.error.message); return; }
    toast({ title: 'Officer assigned', body: `${options.find((o) => o.id === person)?.name} · ${place.place}` });
    setPerson('');
  };
  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    const r = await removeOfficer({ college_id: place.college_id, person_id: removing.id });
    setBusy(false);
    toast(r.ok ? { title: `${removing.name} removed`, body: place.place, tone: 'info' } : { title: r.error.message, tone: 'error' });
    setRemoving(null);
  };

  return (
    <Dialog open onClose={onClose} title={place.place} footer={<Button variant="secondary" className="bg-field!" onClick={onClose}>Close</Button>}>
      <p className="tabular text-ink-3">{place.college_name} · {fmtNumber(place.voters)} voters · {place.kiosks.length ? place.kiosks.join(', ') : 'kiosks are set up on voting morning'}</p>
      <h3 className="mt-4 text-[15px] font-bold text-ink">Officers</h3>
      {place.officers.length ? (
        <ul className="divide-y divide-hairline">
          {place.officers.map((o) => (
            <li key={o.id ?? 'file'} className="flex min-h-12 items-center justify-between gap-3">
              <span className="font-semibold text-ink">{o.name}</span>
              <Button variant="text" className="text-danger-fg!" aria-label={`Remove ${o.name} from ${place.place}`} onClick={() => setRemoving({ id: o.id, name: o.name })}>Remove</Button>
            </li>
          ))}
        </ul>
      ) : <p className="py-2 text-wait-fg">Nobody is assigned yet.</p>}
      {removing ? (
        <div role="alert" className="mt-2 rounded-input bg-wait-bg p-4 text-wait-fg">
          <p className="font-bold">Remove {removing.name} from {place.place}?</p>
          {place.officers.length === 1 && <p className="text-[14px]">This place will then have no officer.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="destructive" className="bg-tile!" onClick={remove} loading={busy} loadingText="Removing…">Remove officer</Button>
            <Button variant="secondary" onClick={() => setRemoving(null)}>Keep</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3 border-t border-hairline pt-4">
          <SelectField label="Add an officer" value={person} onChange={(e) => { setPerson(e.target.value); setError(null); }} error={error} helper="Candidates, party representatives and system administrators can't be polling officers.">
            <option value="">Choose a person</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.name} · {o.title}</option>)}
          </SelectField>
          <Button full onClick={assign} loading={busy} loadingText="Assigning…">Assign officer</Button>
        </div>
      )}
    </Dialog>
  );
}
