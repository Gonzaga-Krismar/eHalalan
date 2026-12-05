// Dialog asking for a required written reason (deny, reject). Calls onSubmit(reason); returns an error string to stay open.
import { useState } from 'react';
import { Dialog } from '@/components/patterns';
import { Button, TextArea } from '@/components/ui';

export function ReasonDialog({ open, onClose, title, body, label = 'Reason', confirmLabel, onSubmit }: {
  open: boolean; onClose: () => void; title: string; body: string; label?: string; confirmLabel: string;
  onSubmit: (reason: string) => Promise<string | null>;
}) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => { setReason(''); setErr(null); onClose(); };
  const go = async () => {
    if (!reason.trim()) { setErr('A reason is required.'); return; }
    setBusy(true);
    const e = await onSubmit(reason.trim());
    setBusy(false);
    if (e) setErr(e); else close();
  };
  return (
    <Dialog open={open} onClose={close} title={title}
      footer={<><Button variant="secondary" className="bg-field" onClick={close}>Cancel</Button><Button variant="destructive" loading={busy} loadingText="Saving" onClick={go}>{confirmLabel}</Button></>}>
      <p className="mb-4">{body}</p>
      <TextArea label={label} value={reason} rows={4} error={err} onChange={(e) => { setReason(e.target.value); setErr(null); }} />
    </Dialog>
  );
}
