// STF-04 · Notifications · /console/notifications · P3
// Purpose: notices for this person: the ones that need action first, then updates.
// Permission: any staff. API: listNotifications, markNotificationRead.
import { BellRing, ChevronRight } from 'lucide-react';
import { PageHeader, Tile, Button } from '@/components/ui';
import { ScreenState, EmptyState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listNotifications, markNotificationRead, useNow, type ConsoleNotification } from '@/mock/api';
import { fmtRelative, cn } from '@/lib/format';
import { navigate } from '@/lib/router';

export default function Notifications() {
  const q = useApi(() => listNotifications(), []);
  const now = useNow(60_000);
  const unread = q.data?.filter((n) => !n.read) ?? [];
  return (
    <div data-screen="STF-04" className="max-w-3xl">
      <PageHeader title="Notifications" sub={q.data ? (unread.length ? `${unread.length} unread.` : 'You have read everything.') : undefined}
        actions={unread.length ? <Button variant="text" onClick={async () => { await markNotificationRead({ id: 'all', ids: q.data!.map((n) => n.id) }); }}>Mark all as read</Button> : undefined} />
      <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<Tile><EmptyState icon={<BellRing />} title="No notifications" body="New notices appear here." /></Tile>}>
        {(list) => (
          <div className="flex flex-col gap-4">
            <Group title="Needs your action" items={list.filter((n) => n.needs_action)} now={now} empty="Nothing needs your action." />
            {list.some((n) => !n.needs_action) && <Group title="Updates" items={list.filter((n) => !n.needs_action)} now={now} empty="" />}
          </div>
        )}
      </ScreenState>
    </div>
  );
}

function Group({ title, items, now, empty }: { title: string; items: ConsoleNotification[]; now: Date; empty: string }) {
  return (
    <Tile pad="sm" className="md:p-5">
      <h2 className="px-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
      {items.length === 0 ? <p className="px-1 pt-1 pb-1 text-[14px] text-ink-3">{empty}</p> : (
        <ul className="mt-1 divide-y divide-hairline">
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={async () => { await markNotificationRead({ id: n.id }); navigate(n.to); }} className="press flex min-h-14 w-full items-start gap-2.5 rounded-xl px-1 py-3 text-left">
                <span aria-hidden className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-green')} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-[15px] leading-[21px]', n.needs_action && !n.read ? 'font-bold text-ink' : 'font-medium text-ink-2')}>{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</span>
                  {n.body && <span className="line-clamp-2 text-[14px] text-ink-3">{n.body}</span>}
                  <span className="block text-[13px] text-ink-3">{fmtRelative(n.at, now)}</span>
                </span>
                <ChevronRight className="mt-1 size-4 shrink-0 text-ink-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}
