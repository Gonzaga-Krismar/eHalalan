// STU-10 · Notices · /me/notices · P2
// Purpose: the student's messages (confirmation emails, notices). Mark as read.
// Permission: signed-in student. API: listMyNotices, markMyNoticeRead.
import { Bell } from 'lucide-react';
import { PageHeader, Tile } from '@/components/ui';
import { EmptyState, ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listMyNotices, markMyNoticeRead } from '@/mock/api';
import { cn, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const textButton = 'press inline-flex min-h-11 items-center rounded-lg text-[0.875rem] font-bold text-green underline-offset-4 hover:underline';

export default function Notices(_: ScreenProps) {
  const q = useApi(() => listMyNotices(), []);
  const mark = async (id: string) => { await markMyNoticeRead({ id }); q.reload(); };
  return (
    <div data-screen="STU-10" className="mx-auto max-w-[720px]">
      <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<><PageHeader title="Notices" /><EmptyState icon={<Bell />} title="No notices yet" body="Messages about your registration, ballots and cases show up here." /></>}>{(list) => {
        const unread = list.filter((n) => !n.read).length;
        return (<>
          <PageHeader className="mb-2!" title="Notices" sub={unread ? `${unread} unread` : 'You are all caught up.'}
            actions={unread > 0 ? <button type="button" className={textButton} onClick={() => mark('all')}>Mark all as read</button> : undefined} />
          <ul className="overflow-hidden rounded-tile bg-tile">
            {list.map((n, i) => (
              <li key={n.id} className={cn('px-5 py-4', i > 0 && 'border-t border-hairline')}>
                <h2 className={cn('text-[1rem] leading-6 text-ink', n.read ? 'font-semibold' : 'font-extrabold')}>
                  {!n.read && <span className="mr-2 text-green"><span aria-hidden>● </span>New</span>}{n.subject}
                </h2>
                <p className="text-[0.8125rem] text-ink-3">{fmtDateTime(n.at)}</p>
                <p className="mt-1 max-w-[65ch] text-[0.9375rem] text-ink-2">{n.body}</p>
                {!n.read && <button type="button" className={textButton} aria-label={`Mark as read: ${n.subject}`} onClick={() => mark(n.id)}>Mark as read</button>}
              </li>
            ))}
          </ul>
        </>);
      }}</ScreenState>
    </div>
  );
}
