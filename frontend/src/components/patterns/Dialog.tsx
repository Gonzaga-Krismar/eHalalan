// Bottom sheet on phone, centred dialog on desktop. Focus trapped, Esc closes, focus returns to the trigger.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, Lock } from 'lucide-react';
import { Button, type ButtonVariant } from '@/components/ui/Button';
import { CodeInput } from '@/components/ui/CodeInput';
import { cn } from '@/lib/format';
import { requestReconfirmCode, reconfirm } from '@/mock/api/shared';

export function Dialog({ open, onClose, title, children, footer, wide, labelledBy }: { open: boolean; onClose: () => void; title: ReactNode; children?: ReactNode; footer?: ReactNode; wide?: boolean; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLElement | null>(null);
  // Kept in a ref so a parent redraw never re-runs the effect below and moves focus.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    prev.current = document.activeElement as HTMLElement;
    const el = ref.current;
    const first = Array.from(el?.querySelectorAll<HTMLElement>('input,button:not([data-close]),select,textarea,[href]') ?? []).find((n) => n.getClientRects().length > 0);
    (first ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); }
      if (e.key === 'Tab' && el) {
        const f = Array.from(el.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])'));
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev.current?.focus?.(); };
  }, [open]);
  if (!open) return null;
  const id = labelledBy ?? 'dlg-title';
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        className={cn('animate-rise relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-tile p-6 pb-[max(24px,env(safe-area-inset-bottom))] outline-none md:rounded-[28px]', wide ? 'md:max-w-[640px]' : 'md:max-w-[480px]')}>
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id={id} className="text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{title}</h2>
          <button type="button" data-close onClick={onClose} aria-label="Close" className="press -mt-1 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-field"><X className="size-5" /></button>
        </div>
        <div className="text-[15px] leading-[22px] text-ink-2">{children}</div>
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 md:flex-row md:justify-end">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmOptions {
  title: ReactNode;
  /** one sentence naming the consequence */
  body: ReactNode;
  confirmLabel: string;
  confirmingLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'destructive';
  /** 🔒 sensitive action: after confirming, ask for the 6-digit re-confirm code (Demo inbox) */
  sensitive?: boolean;
  children?: ReactNode;
}

/**
 * Confirm dialog. `onConfirm` runs the real action and returns true to close or false/string to stay open (string = error message).
 * For 🔒 actions set `sensitive`: the dialog sends a code to the Demo inbox and verifies it before calling onConfirm.
 */
export function ConfirmDialog({ open, onClose, onConfirm, ...o }: ConfirmOptions & { open: boolean; onClose: () => void; onConfirm: () => Promise<boolean | string> | boolean | string }) {
  const [step, setStep] = useState<'confirm' | 'code'>('confirm');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (open) { setStep('confirm'); setCode(''); setError(null); setBusy(false); } }, [open]);

  const run = async () => {
    setBusy(true); setError(null);
    const r = await onConfirm();
    setBusy(false);
    if (r === true) onClose(); else if (typeof r === 'string') setError(r);
  };
  const primary = async () => {
    if (o.sensitive && step === 'confirm') {
      setBusy(true); await requestReconfirmCode(); setBusy(false); setStep('code'); return;
    }
    if (o.sensitive && step === 'code') {
      setBusy(true); const v = await reconfirm({ code }); setBusy(false);
      if (!v.ok) { setError(v.error.message); return; }
    }
    await run();
  };
  const variant: ButtonVariant = o.tone === 'destructive' ? 'destructive' : 'primary';
  return (
    <Dialog open={open} onClose={busy ? () => {} : onClose} title={step === 'code' ? <span className="inline-flex items-center gap-2"><Lock className="size-5 text-green" aria-hidden />Enter your re-confirm code</span> : o.title}
      footer={<>
        <Button variant="secondary" className="bg-field" onClick={onClose} disabled={busy}>{o.cancelLabel ?? 'Cancel'}</Button>
        <Button variant={variant} onClick={primary} loading={busy} loadingText={step === 'code' ? 'Checking…' : o.confirmingLabel ?? 'Working…'} disabled={step === 'code' && code.length < 6}>
          {step === 'code' ? 'Confirm' : o.confirmLabel}
        </Button>
      </>}>
      {step === 'confirm' ? (
        <>
          <p>{o.body}</p>
          {o.children}
          {o.sensitive && <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-3"><Lock className="size-4" aria-hidden />Sensitive action. We'll ask for a 6-digit code next.</p>}
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p>We sent a 6-digit code to your email. <span className="text-ink-3">(Demo: open the Demo inbox.)</span></p>
          <CodeInput value={code} onChange={setCode} label="Re-confirm code" autoFocus error={!!error} />
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-[14px] font-semibold text-danger-fg">{error}</p>}
    </Dialog>
  );
}
