// PUB-03 · News post · /news/:slug · P2. Drafts are not reachable (Not found). API: getNews, listNews.
// Way back on top, the text at reading width, share under it, a few more posts beside it.
import { Link2 } from 'lucide-react';
import { Button, ListGroup, ListRow, PageHeader, Tile } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { BackLink, GroupTitle, NotFoundView, PageState } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getNews, listNews } from '@/mock/api';
import { fmtDateTime, fmtDay } from '@/lib/format';
import type { NewsPost as Post } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const KIND: Record<Post['category'], string> = { announcement: 'Announcement', resolution: 'Resolution', meeting: 'Meeting', notice: 'Notice', results: 'Results' };

export default function NewsPost({ params }: ScreenProps) {
  const q = useApi(() => getNews(params.slug), [params.slug]);
  const more = useApi(() => listNews(), []);
  const toast = useToast();
  if (q.status === 'error' && q.error.status === 404) return <div data-screen="PUB-03"><NotFoundView title="We can't find that post" /></div>;
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); } catch { /* clipboard may be blocked in the demo */ }
    toast({ title: 'Link copied', body: 'Paste it anywhere to share this post.', tone: 'success' });
  };
  return (
    <div data-screen="PUB-03">
      <BackLink to="/news">All news</BackLink>
      <PageState q={q} title="News">
        {(n) => {
          const others = (more.data ?? []).filter((x) => x.id !== n.id).slice(0, 4);
          return (
            <>
              <PageHeader eyebrow={`${KIND[n.category]}${n.published_at ? ` · ${fmtDateTime(n.published_at)}` : ''}`} title={n.title} className="max-w-3xl" />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
                <div className="lg:col-span-8">
                  <Tile as="article"><p className="max-w-[68ch] text-[17px] leading-7 whitespace-pre-line text-ink-2">{n.body}</p></Tile>
                  <Button variant="text" className="mt-2" icon={<Link2 className="size-[18px]" />} onClick={share}>Share this post</Button>
                </div>
                {others.length > 0 && (
                  <aside aria-label="More news" className="lg:col-span-4">
                    <GroupTitle className="mb-1">More news</GroupTitle>
                    <ListGroup>{others.map((x) => <ListRow key={x.id} to={`/news/${x.slug}`} label={x.title} sub={x.published_at ? fmtDay(x.published_at) : undefined} />)}</ListGroup>
                  </aside>
                )}
              </div>
            </>
          );
        }}
      </PageState>
    </div>
  );
}
