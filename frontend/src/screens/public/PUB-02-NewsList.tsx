// PUB-02 · News list · /news · P2. Announcements, resolutions, notices. API: listNews, listElections.
// One reading list, pinned first then newest. Filters: category side list (desktop) or two selects
// (phone and tablet). Search, category, election and page stay in the URL.
import { useEffect, useState } from 'react';
import { Newspaper, Pin } from 'lucide-react';
import { Button, PageHeader, SearchField, SelectField, Tile } from '@/components/ui';
import { EmptyState, ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listElections, listNews } from '@/mock/api';
import { Link, setQuery } from '@/lib/router';
import { cn, fmtDay } from '@/lib/format';
import type { NewsPost } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const CATS = [
  { value: 'all', label: 'All posts' }, { value: 'announcement', label: 'Announcements' }, { value: 'resolution', label: 'Resolutions' },
  { value: 'meeting', label: 'Meetings' }, { value: 'notice', label: 'Notices' }, { value: 'results', label: 'Results' },
];
const KIND: Record<NewsPost['category'], string> = { announcement: 'Announcement', resolution: 'Resolution', meeting: 'Meeting', notice: 'Notice', results: 'Results' };
const PER = 10;

export default function NewsList({ query }: ScreenProps) {
  const category = query.get('category') ?? 'all';
  const election = query.get('election') ?? 'all';
  const search = query.get('q') ?? '';
  const page = Number(query.get('page') ?? 1);
  const [text, setText] = useState(search);
  useEffect(() => { const t = setTimeout(() => { if (text !== search) setQuery({ q: text || null, page: null }); }, 300); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = useApi(() => listNews({ category: category === 'all' ? undefined : (category as NewsPost['category']), search }), [category, search]);
  const els = useApi(() => listElections(), []);
  const filtered = category !== 'all' || election !== 'all' || search !== '';
  const pickCategory = (v: string) => setQuery({ category: v === 'all' ? null : v, page: null });
  const clear = () => { setText(''); setQuery({ q: null, category: null, election: null, page: null }); };
  const electionSelect = (
    <SelectField label="Election" className="bg-tile" value={election} onChange={(e) => setQuery({ election: e.target.value === 'all' ? null : e.target.value, page: null })}>
      <option value="all">All elections</option>
      {(els.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.short_name}</option>)}
    </SelectField>
  );

  return (
    <div data-screen="PUB-02">
      <PageHeader eyebrow="ELECOM" title="News" sub="Official announcements, resolutions and notices." />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex flex-col gap-3 lg:col-span-3">
          <SearchField label="Search news" placeholder="Search news" value={text} onChange={(e) => setText(e.target.value)} className="md:max-w-md [&_input]:bg-tile" />
          <div className="grid grid-cols-2 gap-3 md:max-w-md lg:hidden">
            <SelectField label="Type" className="bg-tile" value={category} onChange={(e) => pickCategory(e.target.value)}>
              {CATS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </SelectField>
            {electionSelect}
          </div>
          <nav aria-label="Type of post" className="hidden lg:block">
            <ul>
              {CATS.map((c) => (
                <li key={c.value}>
                  <button type="button" aria-current={category === c.value ? 'true' : undefined} onClick={() => pickCategory(c.value)}
                    className={cn('press flex min-h-10 w-full items-center border-l-[3px] pl-3 text-left text-[15px]', category === c.value ? 'border-green font-bold text-ink' : 'border-transparent font-semibold text-ink-3-grey hover:text-ink')}>{c.label}</button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden lg:block">{electionSelect}</div>
        </div>

        <div className="min-w-0 lg:col-span-9">
          <ScreenState q={q}>
            {(all) => {
              const list = all.filter((n) => election === 'all' || n.election_id === election).sort((a, b) => Number(b.pinned) - Number(a.pinned));
              if (!list.length) {
                return (
                  <Tile>
                    {filtered
                      ? <EmptyState icon={<Newspaper />} title="No posts match" body="Try another type or election, or clear the search." action={<Button variant="tonal" onClick={clear}>Clear filters</Button>} />
                      : <EmptyState icon={<Newspaper />} title="No news yet" body="ELECOM posts announcements and notices here." />}
                  </Tile>
                );
              }
              const slice = list.slice((page - 1) * PER, page * PER);
              return (
                <>
                  <p className="sr-only" aria-live="polite">{list.length} {list.length === 1 ? 'post' : 'posts'}</p>
                  <Tile pad="sm">
                    <ul className="divide-y divide-hairline">
                      {slice.map((n) => (
                        <li key={n.id}>
                          <Link to={`/news/${n.slug}`} className="press block rounded-xl px-1 py-3.5">
                            <p className="tabular flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-ink-3">
                              {n.pinned && <span className="inline-flex items-center gap-1 text-ink"><Pin className="size-3.5 text-green" aria-hidden />Pinned</span>}
                              <span>{n.published_at ? `${fmtDay(n.published_at)} · ` : ''}{KIND[n.category]}</span>
                            </p>
                            <h2 className="mt-0.5 text-[17px] leading-6 font-extrabold tracking-[-0.01em] text-ink">{n.title}</h2>
                            <p className="mt-0.5 max-w-[68ch] text-[14px] text-ink-3">{n.excerpt}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Tile>
                  {list.length > PER && (
                    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
                      <Button variant="secondary" disabled={page <= 1} onClick={() => setQuery({ page: page - 1 })}>Previous</Button>
                      <span className="tabular text-[14px] text-ink-3-grey">{(page - 1) * PER + 1}–{Math.min(page * PER, list.length)} of {list.length}</span>
                      <Button variant="secondary" disabled={page * PER >= list.length} onClick={() => setQuery({ page: page + 1 })}>Next</Button>
                    </nav>
                  )}
                </>
              );
            }}
          </ScreenState>
        </div>
      </div>
    </div>
  );
}
