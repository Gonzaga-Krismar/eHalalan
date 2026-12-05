// ADM-06 · Settings · /console/admin/settings · P3
// Purpose: a few switches that change how registration works. Off by default; every change needs a confirm.
// Permission: Admin · approve. API: getSettings, updateSettings.
import { useState } from 'react';
import { Lock } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Switch } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { AdminTabs } from '@/components/patterns/records/AreaTabs';
import { Facts, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/format';
import { getSettings, updateSettings } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Key = 'cmu_email_shortcut' | 'any_desk_can_approve';
const COPY: Record<Key, { label: string; what: string; on: string; off: string }> = {
  cmu_email_shortcut: {
    label: 'CMU email shortcut', what: 'Lets students register with their CMU email instead of visiting the desk.',
    on: 'This only asks for approval. The shortcut stays off until an ELECOM head approves it.', off: 'Students will register at their college desk again.',
  },
  any_desk_can_approve: {
    label: 'Any desk can approve', what: "Any college desk can approve a registration, not only the student's own college.",
    on: 'Every college desk will be able to approve any registration, right away.', off: "Only the student's own college desk will be able to approve.",
  },
};

export default function Settings(_: ScreenProps) {
  const q = useApi(() => getSettings(), []);
  const toast = useToast();
  const [t, setT] = useState<{ key: Key; value: boolean } | null>(null);
  const run = async () => {
    if (!t) return false;
    const r = await updateSettings({ [t.key]: t.value });
    if (!r.ok) return r.error.message;
    toast(r.data.requested_approval ? { title: 'Request sent', body: 'The shortcut stays off until an ELECOM head approves.', tone: 'success' } : { title: 'Setting saved', body: 'It is in the audit log.', tone: 'success' });
    q.reload(); return true;
  };
  const sensitive = t?.key === 'cmu_email_shortcut' && t.value;
  return (
    <div data-screen="ADM-06">
      <AdminTabs active="settings" />
      <PageHeader eyebrow="Admin" title="Settings" sub="Every change is confirmed and written to the audit log." />
      <ScreenState q={q}>
        {({ settings, pending, approvers }) => (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            <Tile>
              <TileHeader title="Registration" className="mb-1" />
              <div className="divide-y divide-hairline">
                {(Object.keys(COPY) as Key[]).map((k) => {
                  const waiting = pending.includes(k);
                  return (
                    <div key={k} data-setting={k} className="py-3.5">
                      <Switch label={<span className="inline-flex items-center gap-1.5">{COPY[k].label}{k === 'cmu_email_shortcut' && <Lock className="size-4 text-green" aria-label="Sensitive" />}</span>}
                        description={COPY[k].what} checked={settings[k]} onChange={(v) => setT({ key: k, value: v })} disabled={waiting} />
                      <p className={cn('mt-1 text-[14px] font-semibold', waiting ? 'text-wait-fg' : 'text-ink-2')}>
                        {waiting ? `Off for now. Waiting for ${orList(approvers) || 'an ELECOM head'} to approve.` : settings[k] ? 'On' : k === 'cmu_email_shortcut' ? 'Off. Turning it on needs an ELECOM head.' : 'Off'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Tile>
            <Tile>
              <TileHeader title="Automatic sign-out" sub="Set by the election rules. These cannot be changed." className="mb-1" />
              <Facts items={[
                ['Staff, after no activity', '30 minutes'],
                ['Student with an open ballot, after no activity', '15 minutes (warning at 13)'],
                ['Voting kiosk, after no activity', '3 minutes (warning at 2)'],
              ]} />
            </Tile>
            <p className="text-[14px] text-ink-3-grey">Demo mode is on. Everything here is made-up data.</p>
          </div>
        )}
      </ScreenState>
      <ConfirmDialog open={!!t} onClose={() => setT(null)} onConfirm={run} sensitive={sensitive}
        title={t ? (sensitive ? `Ask to turn on the ${COPY[t.key].label}?` : `Turn ${t.value ? 'on' : 'off'} “${COPY[t.key].label}”?`) : ''}
        body={t ? (t.value ? COPY[t.key].on : COPY[t.key].off) : ''}
        confirmLabel={sensitive ? 'Ask for approval' : t?.value ? 'Turn on' : 'Turn off'} />
    </div>
  );
}
