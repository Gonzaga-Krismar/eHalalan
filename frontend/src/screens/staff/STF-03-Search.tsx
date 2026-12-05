// STF-03 · Search · overlay (Ctrl K) · P2
// Purpose: find people, candidates, applications and cases. Permission-filtered and scope-limited; student lookups are logged.
// Permission: any staff. API: searchConsole.
import { useEffect, useRef, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { Dialog } from '@/components/patterns';
import { Spinner } from '@/components/ui';
import { searchConsole, type SearchGroups } from '@/mock/api';
import { navigate } from '@/lib/router';
import { cn } from '@/lib/format';

const LABEL: Record<keyof SearchGroups, string> = { pages: 'Pages', students: 'Students', candidates: 'Candidates', applications: 'Applications', cases: 'Cases' };

export default function Search({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [res, setRes] = useState<SearchGroups | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const id = useRef(0);
  useEffect(() => {
    if (!open) { setText(''); setRes(null); return; }
  }, [open]);
  useEffect(() => {
    if (!text.trim()) { setRes(null); setErr(null); return; }
    const mine = ++id.current;
    setBusy(true);
    const t = setTimeout(async () => {
      const r = await searchConsole(text);
      if (mine !== id.current) return;
      setBusy(false);
      if (r.ok) { setRes(r.data); setErr(null); setActive(0); } else setErr(r.error.message);
    }, 250);
    return () => clearTimeout(t);
  }, [text]);

  const flat = res ? (Object.keys(LABEL) as Array<keyof SearchGroups>).flatMap((k) => res[k].map((r) => ({ ...r, group: k }))) : [];
  const go = (to: string) => { onClose(); navigate(to); };
  const count = flat.length === 1 ? '1 result' : `${flat.length} results`;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === 'Enter' && flat[active]) go(flat[active].to);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Search">
      <div data-screen="STF-03" onKeyDown={onKey}>
        <div className="relative">
          <label htmlFor="console-search" className="sr-only">Search students, candidates, applications and cases</label>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-green" aria-hidden />
          <input id="console-search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, student ID or COC-2027-0142"
            className="h-12 w-full rounded-input bg-field pr-10 pl-11 text-[16px] text-ink outline-none placeholder:text-ink-4 focus:shadow-[inset_0_0_0_2px_var(--color-green)]" />
          {busy && <span className="absolute top-1/2 right-4 -translate-y-1/2"><Spinner /></span>}
        </div>
        <div aria-live="polite" className="mt-4 max-h-[50vh] overflow-y-auto">
          {err && <p role="alert" className="text-danger-fg">{err}</p>}
          {!text.trim() && <p className="text-ink-3">Type a name, student ID, application reference or case number. For example “Lea” or “COC-2027-0142”. You only see what your role allows.</p>}
          {res && flat.length > 0 && <p className="sr-only">{count}. Use the up and down arrows, then Enter.</p>}
          {res && flat.length === 0 && !busy && <p className="text-ink-3">No matches for "{text}". Try a shorter search.</p>}
          {res && (Object.keys(LABEL) as Array<keyof SearchGroups>).filter((k) => res[k].length).map((k) => (
            <section key={k} className="mb-3">
              <h3 className="mb-1 text-[13px] font-bold text-ink-3">{LABEL[k]}</h3>
              {k === 'students' && <p className="mb-1 text-[13px] text-ink-3">Student IDs are partly hidden. Student searches are logged.</p>}
              <ul>
                {res[k].map((r) => {
                  const i = flat.findIndex((f) => f.id === r.id && f.group === k);
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => go(r.to)} onMouseEnter={() => setActive(i)}
                        className={cn('press flex min-h-12 w-full flex-col items-start justify-center rounded-[14px] px-3 py-2 text-left', i === active ? 'bg-green-light' : 'hover:bg-field')}>
                        <span className="font-bold text-ink">{r.title}</span>
                        {'sub' in r && r.sub && <span className={cn('text-[13px]', i === active ? 'text-ink-2' : 'text-ink-3')}>{r.sub}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
