// Sub-navigation for the Tally, Records and Admin areas. Each tab is a screen; only screens
// this person may open are listed (same rules as the routes).
import { useEffect, useRef } from 'react';
import { LinkTabs } from '@/components/patterns/Tabs';
import { useSession } from '@/mock/api';
import type { Level, Module } from '@/data/types';

function useCan() {
  const s = useSession();
  return {
    can: (m: Module, l: Level) => !!s.perms.grants[m]?.includes(l),
    watcher: s.perms.is_watcher,
    head: !!s.user?.role_ids?.includes('role-ssc-head'),
    admin: !!s.user?.role_ids?.includes('role-system-admin'),
  };
}

type Tab = { key: string; to: string; label: string; show: boolean };

function Row({ tabs, active, label }: { tabs: Tab[]; active: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const list = tabs.filter((t) => t.show);
  // On a phone the row scrolls: keep the current tab in sight.
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const rail = ref.current?.querySelector<HTMLElement>('nav');
    if (el && rail) rail.scrollLeft = Math.max(0, el.offsetLeft - rail.clientWidth / 2 + el.clientWidth / 2);
  }, [active, list.length]);
  if (list.length < 2) return null;
  return <div ref={ref}><LinkTabs tabs={list} active={active} label={label} /></div>;
}

export type TallyTab = 'turnout' | 'checks' | 'certify' | 'publish' | 'ties' | 'versions' | 'zipgrade';
export function TallyTabs({ active, electionId = 'el-ssc-2027' }: { active: TallyTab; electionId?: string }) {
  const { can, watcher } = useCan();
  const manage = can('tally', 'manage');
  const witness = watcher && !manage;
  return (
    <Row label="Tally sections" active={active} tabs={[
      { key: 'turnout', to: '/console/tally/turnout', label: 'Turnout', show: can('tally', 'view') || watcher },
      { key: 'checks', to: '/console/tally/checks', label: 'Checks', show: manage },
      { key: 'certify', to: `/console/tally/certify/${electionId}`, label: 'Certify', show: can('tally', 'approve') || watcher },
      { key: 'publish', to: `/console/tally/publish/${electionId}`, label: 'Publish', show: can('tally', 'approve') },
      { key: 'ties', to: '/console/tally/ties', label: 'Ties', show: manage },
      { key: 'versions', to: `/console/tally/versions/${electionId}`, label: 'Versions', show: can('tally', 'view') && !witness },
      { key: 'zipgrade', to: '/console/tally/zipgrade', label: 'ZipGrade', show: manage && active === 'zipgrade' },
    ]} />
  );
}

export type RecordsTab = 'cases' | 'audit' | 'archive' | 'handover' | 'approvals';
export function RecordsTabs({ active }: { active: RecordsTab }) {
  const { can, head } = useCan();
  return (
    <Row label="Records sections" active={active} tabs={[
      { key: 'cases', to: '/console/records/cases', label: 'Cases', show: can('records', 'view') },
      { key: 'approvals', to: '/console/admin/approvals', label: 'Approvals', show: head && can('records', 'approve') },
      { key: 'audit', to: '/console/records/audit', label: 'Audit log', show: can('records', 'view') },
      { key: 'archive', to: '/console/records/archive', label: 'Archive', show: can('records', 'approve') },
      { key: 'handover', to: '/console/records/handover', label: 'Handover', show: can('records', 'approve') },
    ]} />
  );
}

export type AdminTab = 'users' | 'roles' | 'watchers' | 'system' | 'settings';
export function AdminTabs({ active }: { active: AdminTab }) {
  const { can, admin } = useCan();
  return (
    <Row label="Administration sections" active={active} tabs={[
      { key: 'users', to: '/console/admin/users', label: 'Users', show: can('admin', 'view') },
      { key: 'roles', to: '/console/admin/roles', label: 'Roles', show: can('admin', 'approve') },
      { key: 'watchers', to: '/console/admin/watchers', label: 'Watchers', show: can('admin', 'manage') },
      { key: 'system', to: '/console/admin/system', label: 'System', show: admin && can('admin', 'approve') },
      { key: 'settings', to: '/console/admin/settings', label: 'Settings', show: can('admin', 'approve') },
    ]} />
  );
}
