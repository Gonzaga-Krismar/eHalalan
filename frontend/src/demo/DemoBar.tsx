// DEMO-01 / DEMO-02: presenter controls. Not part of the product: neutral grey so it's never confused with real UI.
// Hidden on the kiosk unless ?demo=1, and in the voting flow (press Alt+D to open it anyway).
import { useEffect, useMemo, useState } from 'react';
import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { getState, setState, applyMoment, reset, useStore } from '@/mock/store';
import { setActor } from '@/mock/api/shared';
import { audit } from '@/mock/core';
import { SCENARIOS } from '@/mock/scenarios';
import { Switch } from '@/components/ui/Controls';
import { ConfirmDialog, useToast } from '@/components/patterns';
import { navigate, useLocation } from '@/lib/router';
import { cn, fmtTime } from '@/lib/format';
import type { Person } from '@/data/types';

type Tab = 'act' | 'moment' | 'scenarios' | 'inbox';

const ACT_AS: Array<{ id: string | null; label: string; sub: string }> = [
  { id: null, label: 'Visitor', sub: 'Not signed in' },
  { id: 'p-lea', label: 'Lea Santos', sub: 'Voter · registers online' },
  { id: 'p-juan', label: 'Juan Dela Cruz', sub: 'Voter · at the desk (duplicate)' },
  { id: 'p-kim', label: 'Kim Navarro', sub: 'Walk-in voter · never registered' },
  { id: 'p-carlo', label: 'Carlo Mendoza', sub: 'Candidate · SSC President' },
  { id: 'p-bea', label: 'Bea Villanueva', sub: 'Party Alpha rep' },
  { id: 'p-rina', label: 'Rina V.', sub: 'College C desk' },
  { id: 'p-ana', label: 'Ana P.', sub: 'College C head' },
  { id: 'p-lito', label: 'Lito F.', sub: 'SSC screener' },
  { id: 'p-maria', label: 'Maria Reyes', sub: 'SSC head · Chief Commissioner' },
  { id: 'p-jose', label: 'Jose C.', sub: 'Head, Canvassing' },
  { id: 'p-paolo', label: 'Paolo Cruz', sub: 'Party Beta watcher' },
  { id: 'p-jun', label: 'Jun T.', sub: 'Polling officer, College C' },
  { id: 'p-rico', label: 'Rico B.', sub: 'System Admin' },
];

/** Where each person lands after "Act as". */
export function homeFor(p: Person | null): string {
  if (!p) return '/';
  if (p.role_ids?.includes('role-polling-officer')) return '/polling';
  if (p.kind === 'staff' || p.role_ids?.includes('role-watcher')) return '/console';
  if (p.capabilities?.includes('candidate')) return '/me/candidacy';
  if (p.capabilities?.includes('party_rep')) return '/me/party';
  return '/me';
}

export function DemoBar({ hidden }: { hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('act');
  const [confirmReset, setConfirmReset] = useState(false);
  const [other, setOther] = useState('');
  const toast = useToast();
  const { query } = useLocation();
  const actor = useStore((s) => s.session.actor_id);
  const snapId = useStore((s) => s.session.snapshot_id);
  const scenarios = useStore((s) => s.scenarios);
  const emails = useStore((s) => s.db.demo_emails);
  const people = useStore((s) => s.db.people);
  const snaps = useStore((s) => s.db.phase_snapshots);
  const show = !hidden || query.get('demo') === '1';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.altKey && e.key.toLowerCase() === 'd') { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const others = useMemo(() => {
    const s = other.trim().toLowerCase();
    if (!s) return [];
    return people.filter((p) => p.display_name.toLowerCase().includes(s) || (p.student_id ?? '').includes(s)).slice(0, 8);
  }, [other, people]);

  const actAs = (id: string | null) => {
    setActor(id);
    const p = id ? getState().db.people.find((x) => x.id === id) ?? null : null;
    toast({ title: p ? `Acting as ${p.display_name}` : 'Acting as Visitor', tone: 'info' });
    navigate(homeFor(p));
    setOpen(false);
  };
  const moveTo = (id: string) => {
    applyMoment(id);
    const s = getState().db.phase_snapshots.find((x) => x.id === id);
    audit('demo', `Demo: moved to ${s?.label ?? id}`);
    toast({ title: `Moved to ${s?.label ?? id}`, tone: 'info' });
  };

  if (!show && !open) return null;

  return (
    <>
      {show && (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
          aria-label="Demo" className="fixed bottom-[96px] left-4 z-50 inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[#3A3A3F] px-3.5 max-sm:px-0 text-[13px] font-semibold text-white shadow-pop lg:bottom-5 lg:left-auto lg:right-5">
          <FlaskConical className="size-4" aria-hidden /><span className="max-sm:sr-only">Demo</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[75] flex items-end justify-start md:items-end md:p-5 lg:justify-end">
          <div className="absolute inset-0 bg-black/25" onClick={() => setOpen(false)} aria-hidden />
          <div role="dialog" aria-modal="true" aria-label="Demo controls"
            className="animate-rise relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-[24px] bg-[#F7F7F9] text-[#1D1D1F] shadow-pop md:w-[420px] md:rounded-[24px]">
            <div className="flex items-center justify-between border-b border-[#E5E5EA] px-4 py-3">
              <div>
                <p className="text-[15px] font-extrabold">Demo controls</p>
                <p className="text-[12px] text-[#6E6E73]">Prototype only · {snaps.find((s) => s.id === snapId)?.label}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close demo controls" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-[#E5E5EA]"><X className="size-5" /></button>
            </div>
            <div role="tablist" className="flex gap-1 px-3 pt-3">
              {(['act', 'moment', 'scenarios', 'inbox'] as Tab[]).map((t) => (
                <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={cn('h-9 flex-1 rounded-full text-[13px] font-semibold', tab === t ? 'bg-[#3A3A3F] text-white' : 'bg-[#E9E9ED] text-[#3A3A3F]')}>
                  {{ act: 'Act as', moment: 'Moment', scenarios: 'Scenarios', inbox: `Inbox${emails.length ? ` · ${emails.length}` : ''}` }[t]}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {tab === 'act' && (
                <ul className="flex flex-col gap-1">
                  {ACT_AS.map((a) => (
                    <li key={a.label}>
                      <button type="button" onClick={() => actAs(a.id)} className={cn('flex min-h-12 w-full items-center justify-between rounded-[14px] px-3 text-left', actor === a.id ? 'bg-white shadow-active' : 'hover:bg-white/70')}>
                        <span><span className="block text-[14px] font-bold">{a.label}</span><span className="block text-[12px] text-[#6E6E73]">{a.sub}</span></span>
                        {actor === a.id && <span className="text-[12px] font-semibold text-[#3A3A3F]">Current</span>}
                      </button>
                    </li>
                  ))}
                  <li className="mt-2 rounded-[14px] bg-white p-3">
                    <label className="text-[13px] font-bold" htmlFor="demo-other">Other… (search any seeded person)</label>
                    <input id="demo-other" value={other} onChange={(e) => setOther(e.target.value)} placeholder="e.g. Mika Santiago or Ivy" className="mt-1.5 h-10 w-full rounded-[10px] bg-[#F2F2F4] px-3 text-[14px] outline-none" />
                    <ul className="mt-1">{others.map((p) => <li key={p.id}><button type="button" onClick={() => actAs(p.id)} className="flex min-h-10 w-full items-center justify-between rounded-[10px] px-2 text-left text-[14px] hover:bg-[#F2F2F4]"><span className="font-semibold">{p.display_name}</span><span className="text-[12px] text-[#6E6E73]">{p.title ?? p.student_id}</span></button></li>)}</ul>
                  </li>
                </ul>
              )}
              {tab === 'moment' && (
                <ul className="flex flex-col gap-1">
                  {snaps.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => moveTo(s.id)} className={cn('flex min-h-12 w-full items-center justify-between rounded-[14px] px-3 text-left text-[14px]', snapId === s.id ? 'bg-white font-bold shadow-active' : 'hover:bg-white/70')}>
                        {s.label}{snapId === s.id && <span className="text-[12px] font-semibold">Current</span>}
                      </button>
                    </li>
                  ))}
                  <li className="px-3 pt-2 text-[12px] text-[#6E6E73]">Choosing a moment resets the data to the seed, then applies that moment. Server rules still apply.</li>
                </ul>
              )}
              {tab === 'scenarios' && (
                <ul className="flex flex-col gap-1 rounded-[14px] bg-white px-3 py-1">
                  {SCENARIOS.map((s) => (
                    <li key={s.key} className="border-b border-[#F0F0F3] last:border-0">
                      <Switch checked={scenarios[s.key]} label={s.label} description={s.effect}
                        onChange={(v) => setState((d) => { d.scenarios[s.key] = v; })} />
                    </li>
                  ))}
                </ul>
              )}
              {tab === 'inbox' && (
                emails.length === 0 ? <p className="p-6 text-center text-[14px] text-[#6E6E73]">No emails yet. Codes and notices appear here.</p> : (
                  <ul className="flex flex-col gap-2">
                    {emails.map((m) => (
                      <li key={m.id} className="rounded-[14px] bg-white p-3">
                        <div className="flex justify-between gap-2 text-[12px] text-[#6E6E73]"><span>To {m.to}</span><span>{fmtTime(m.at)}</span></div>
                        <p className="mt-0.5 text-[14px] font-bold">{m.subject}</p>
                        {m.code && <p className="tabular my-1 text-[30px] font-extrabold tracking-[.08em]">{m.code}</p>}
                        <p className="text-[13px] text-[#3A3A3F]">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
            <div className="border-t border-[#E5E5EA] p-3">
              <button type="button" onClick={() => setConfirmReset(true)} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E9E9ED] px-4 text-[13px] font-semibold text-[#3A3A3F]"><RotateCcw className="size-4" />Reset demo</button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset the demo?"
        body="All changes are cleared. The demo goes back to Campaign · Apr 24, acting as Visitor." confirmLabel="Reset demo" tone="destructive"
        onConfirm={() => { reset(); navigate('/'); setOpen(false); return true; }} />
    </>
  );
}
