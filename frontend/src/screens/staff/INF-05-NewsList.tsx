// INF-05 · News list · /console/info/news · P2
// Purpose: drafts and published posts. Permission: Info·View. API: listConsoleNews.
import { PageHeader, Tile, Button, Pill } from '@/components/ui';
import { ScreenState, DataTable, EmptyState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listConsoleNews, useSession } from '@/mock/api';
import { navigate } from '@/lib/router';
import { fmtDateTime } from '@/lib/format';
import { hasPerm } from '@/mock/rules';
import { Pin } from 'lucide-react';
import type { NewsPost } from '@/data/types';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Title({ r }: { r: NewsPost }) {
  return <>{r.pinned && <Pin className="mr-1.5 inline size-4 align-[-2px] text-green" aria-label="Pinned" />}{r.title}</>;
}
/** Only the exception (a draft) gets a pill; published posts just show their date. */
function When({ r }: { r: NewsPost }) {
  return r.status === 'draft' ? <Pill tone="waiting">Draft</Pill> : <>{r.published_at ? fmtDateTime(r.published_at) : 'Published'}</>;
}

export default function NewsList() {
  const q = useApi(() => listConsoleNews(), []);
  const { perms } = useSession();
  const manage = hasPerm(perms, 'info', 'manage');
  const add = manage ? <Button to="/console/info/news/new">New post</Button> : undefined;
  return (
    <div data-screen="INF-05">
      <PageHeader eyebrow="Info" title="News" actions={add} />
      <Tile>
        <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<EmptyState title="No posts yet" body={manage ? 'Write the first one with New post.' : 'Posts appear here once someone writes them.'} />}>{(rows) => (
          <DataTable rows={rows} rowKey={(r) => r.id} searchText={(r) => r.title} searchPlaceholder="Search posts" onRowClick={(r) => navigate(`/console/info/news/${r.id}`)} caption="News posts"
            filters={[{ value: 'all', label: 'All', count: rows.length }, { value: 'draft', label: 'Drafts', count: rows.filter((r) => r.status === 'draft').length }, { value: 'published', label: 'Published', count: rows.filter((r) => r.status === 'published').length }]}
            filterFn={(r, f) => f === 'all' || r.status === f} countLabel={(n) => `${n} ${n === 1 ? 'post' : 'posts'}`}
            phoneRow={(r) => (
              <>
                <span className="block font-bold text-ink"><Title r={r} /></span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3">{cap(r.category)}<span aria-hidden>·</span><When r={r} /></span>
              </>
            )}
            columns={[
              { key: 'title', header: 'Title', sort: (r) => r.title, cell: (r) => <span className="font-bold text-ink"><Title r={r} /></span> },
              { key: 'cat', header: 'Category', sort: (r) => r.category, cell: (r) => cap(r.category) },
              { key: 'when', header: 'Published', sort: (r) => r.published_at ?? '~', className: 'tabular whitespace-nowrap', cell: (r) => <When r={r} /> },
            ]} />
        )}</ScreenState>
      </Tile>
    </div>
  );
}
