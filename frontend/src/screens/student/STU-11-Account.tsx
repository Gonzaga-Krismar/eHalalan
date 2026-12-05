// STU-11 · Account and display options · /me/account · P2
// Purpose: masked email, theme, larger text, sign out.
// Permission: signed-in student. API: getMyStatus, signOut.
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button, PageHeader, Segmented, Switch, Tile } from '@/components/ui';
import { ConfirmDialog, ScreenState, useToast } from '@/components/patterns';
import { useLargeText } from '@/components/patterns/student';
import { useApi } from '@/lib/useApi';
import { getMyStatus, signOut } from '@/mock/api';
import { Link, navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

type Theme = 'light' | 'dark' | 'system';
const readTheme = (): Theme => { const t = document.documentElement.dataset.theme; return t === 'light' || t === 'dark' ? t : 'system'; };
const h2 = 'text-[1.0625rem] font-extrabold text-ink';

export default function Account(_: ScreenProps) {
  const q = useApi(() => getMyStatus(), []);
  const toast = useToast();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [large, setLarge] = useLargeText();
  const [confirmAll, setConfirmAll] = useState(false);
  const applyTheme = (t: Theme) => { setTheme(t); if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; };
  const out = async () => { navigate('/'); await signOut(); };
  return (
    <div data-screen="STU-11" className="mx-auto max-w-[640px] lg:max-w-[960px]">
      <PageHeader title="Account" />
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
        <div className="flex flex-col gap-3">
          <ScreenState q={q}>{(d) => (
            <Tile>
              <h2 className={h2}>Your details</h2>
              <dl className="mt-1 divide-y divide-hairline">
                <div className="py-3"><dt className="text-[0.8125rem] text-ink-3">Name</dt><dd className="font-bold text-ink">{d.person.display_name}</dd></div>
                <div className="py-3">
                  <dt className="text-[0.8125rem] text-ink-3">Email</dt>
                  <dd className="tabular font-bold break-all text-ink">{d.person.email_masked ?? 'Not set'}</dd>
                  <dd className="mt-1 text-[0.875rem] text-ink-2">After approval, only your college desk can change it. Bring your CMU ID and say why.</dd>
                </div>
              </dl>
            </Tile>
          )}</ScreenState>
          <Tile className="flex flex-col items-start gap-1">
            <Button variant="tonal" size="lg" className="max-md:w-full" icon={<LogOut className="size-[18px]" />} onClick={out}>Sign out</Button>
            <button type="button" onClick={() => setConfirmAll(true)} className="press inline-flex min-h-11 items-center rounded-lg text-[0.9375rem] font-bold text-danger-fg underline-offset-4 hover:underline">Sign out of all devices</button>
          </Tile>
        </div>
        <Tile className="flex flex-col gap-4">
          <h2 className={h2}>Reading and display</h2>
          <Switch checked={large} onChange={setLarge} label="Larger text" description="Makes everything 20% bigger." />
          <div><p className="mb-1.5 text-[0.875rem] font-bold text-ink">Theme</p>
            <Segmented label="Theme" value={theme} onChange={applyTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Device' }]} /></div>
          <p className="flex flex-wrap gap-x-6 border-t border-hairline pt-1">
            <Link to="/guide" className="inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Voter guide</Link>
            <Link to="/help" className="inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Get help</Link>
          </p>
        </Tile>
      </div>
      <ConfirmDialog open={confirmAll} onClose={() => setConfirmAll(false)} title="Sign out of all devices?" body="Every phone and computer signed in as you will need a new code to sign in again."
        confirmLabel="Sign out everywhere" tone="destructive" onConfirm={async () => { toast({ title: 'Signed out of all devices', tone: 'success' }); await out(); return true; }} />
    </div>
  );
}
