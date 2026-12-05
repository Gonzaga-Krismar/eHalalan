// INF-07 · Pages and documents · /console/info/pages · P3
// Purpose: the public pages and the downloadable documents; upload or replace a document file.
// Permission: Info·Manage. API: listPages, savePage.
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { PageHeader, Tile, Button } from '@/components/ui';
import { ScreenState, EmptyState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listPages, savePage, type InfoPage } from '@/mock/api';
import { fmtDateTime } from '@/lib/format';
import { Link } from '@/lib/router';

/** Where each page lives on the public site. */
const PUBLIC_ROUTE: Record<string, string> = { 'pg-about': '/about', 'pg-guide': '/guide', 'pg-privacy': '/privacy' };

export default function Pages() {
  const q = useApi(() => listPages(), []);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<InfoPage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const pick = (p: InfoPage) => { setTarget(p); input.current?.click(); };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file || !target) return;
    setBusy(target.id);
    const r = await savePage({ id: target.id, file: file.name });
    setBusy(null);
    toast(r.ok ? { title: 'File replaced', body: `${r.data.title} now uses ${file.name}.`, tone: 'success' } : { title: r.error.message, tone: 'error' });
  };
  const updated = (p: InfoPage) => `Updated ${fmtDateTime(p.updated_at)} by ${p.updated_by}`;
  return (
    <div data-screen="INF-07">
      <PageHeader eyebrow="Info" title="Pages and documents" sub="What visitors can read and download on the public site." />
      <input ref={input} type="file" className="sr-only" aria-label="Choose a file" tabIndex={-1} onChange={onFile} />
      <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<Tile><EmptyState title="No pages yet" body="Public pages and documents appear here." /></Tile>}>{(rows) => (
        <div className="grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
          <Group title="Documents" note="Replace a file to publish a new copy." rows={rows.filter((r) => r.kind === 'document')}
            line={(p) => <>{p.file}<span className="block">{updated(p)}</span></>}
            action={(p) => <Button size="sm" variant="tonal" icon={<Upload className="size-4" aria-hidden />} onClick={() => pick(p)} loading={busy === p.id} loadingText="Uploading…" aria-label={`Replace the file of ${p.title}`}>Replace</Button>} />
          <Group title="Pages" note="Page text is edited in the full system, not in this demo." rows={rows.filter((r) => r.kind === 'page')}
            line={updated}
            action={(p) => PUBLIC_ROUTE[p.id] ? <Link to={PUBLIC_ROUTE[p.id]} className="inline-flex min-h-11 min-w-11 items-center justify-end text-[14px] font-bold text-green">View<span className="sr-only"> {p.title}</span></Link> : null} />
        </div>
      )}</ScreenState>
    </div>
  );
}

function Group({ title, note, rows, line, action }: { title: string; note: string; rows: InfoPage[]; line: (p: InfoPage) => React.ReactNode; action: (p: InfoPage) => React.ReactNode }) {
  return (
    <Tile pad="sm" className="md:p-5">
      <h2 className="px-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
      <p className="px-1 text-[13px] text-ink-3">{note}</p>
      <ul className="mt-2 divide-y divide-hairline px-1">
        {rows.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-ink">{p.title}</p>
              <p className="text-[13px] break-words text-ink-3">{line(p)}</p>
            </div>
            <div className="shrink-0">{action(p)}</div>
          </li>
        ))}
      </ul>
    </Tile>
  );
}
