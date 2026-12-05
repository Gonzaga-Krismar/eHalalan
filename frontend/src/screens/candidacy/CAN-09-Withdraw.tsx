// CAN-09 · Withdraw · /me/candidacy/withdraw · P2
// Purpose: withdraw a candidacy with clear consequences. Permission: signed-in student. API: getMyApplication, withdrawApplication.
import { useState } from 'react';
import { Callout, Button, PageHeader, TextArea, TextField, Tile } from '@/components/ui';
import { ConfirmDialog, EmptyState, ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { navigate } from '@/lib/router';
import { getMyApplication, withdrawApplication } from '@/mock/api';

export default function Withdraw() {
  const toast = useToast();
  const q = useApi(() => getMyApplication(), []);
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <div data-screen="CAN-09" className="mx-auto max-w-[640px]">
      <PageHeader eyebrow="Your candidacy" title="Withdraw my candidacy" />
      <ScreenState q={q}>
        {(d) => {
          if (!d.active) return <Tile pad="lg"><EmptyState title="Nothing to withdraw" body="You have no active application." action={<Button to="/me/candidacy" variant="tonal">Back to my tracker</Button>} /></Tile>;
          const pos = d.position?.name ?? '';
          const match = typed.trim().toLowerCase() === pos.toLowerCase();
          const ask = () => { if (!match) { setErr(`Type "${pos}" to confirm.`); document.getElementById('withdraw-confirm')?.focus(); return; } setOpen(true); };
          return (
            <div className="flex flex-col gap-3">
              <p className="text-ink-2">You are withdrawing <b className="text-ink">{pos} · {d.party?.name ?? 'Independent'}</b>{d.application?.reference ? <> (<span className="tabular whitespace-nowrap">{d.application.reference}</span>)</> : null}.</p>
              <Callout tone="warning" title="What happens">
                {d.ballot_locked ? 'The ballot is locked. Your name stays on the ballot with a notice that you withdrew.' : d.filing_open ? 'Your name will not appear on the ballot. You can file again before filing closes.' : 'Your name will not appear on the ballot. Filing is closed, so you cannot file again.'}
              </Callout>
              <Tile className="flex flex-col gap-4">
                <TextArea label="Reason" optional rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
                <TextField id="withdraw-confirm" label={`Type "${pos}" to confirm`} helper="This protects you from withdrawing by mistake." error={err} value={typed} onChange={(e) => { setTyped(e.target.value); setErr(null); }} autoComplete="off" />
                <div className="flex flex-col gap-2 md:flex-row">
                  <Button variant="tonal" size="lg" full to="/me/candidacy">Keep my candidacy</Button>
                  <Button variant="destructive" size="lg" full onClick={ask}>Withdraw my candidacy</Button>
                </div>
              </Tile>
              <ConfirmDialog open={open} onClose={() => setOpen(false)} tone="destructive" title="Withdraw your candidacy?"
                body={d.ballot_locked ? 'Your name stays on the ballot with a withdrawn notice, and this cannot be undone.' : 'Your application is withdrawn and this cannot be undone.'}
                confirmLabel="Withdraw" confirmingLabel="Withdrawing…" cancelLabel="Keep it"
                onConfirm={async () => { const r = await withdrawApplication({ reason }); if (!r.ok) return r.error.message; toast({ title: 'Candidacy withdrawn', tone: 'info' }); navigate('/me/candidacy'); return true; }} />
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}
