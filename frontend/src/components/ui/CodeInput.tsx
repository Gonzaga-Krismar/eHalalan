import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/format';

/** 6-box OTP input. Paste fills all. `error` shakes once (not under reduced motion). */
export function CodeInput({ value, onChange, length = 6, error, label = 'Code', autoFocus, disabled, large }: {
  value: string; onChange: (v: string) => void; length?: number; error?: boolean; label?: string; autoFocus?: boolean; disabled?: boolean; large?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length }, (_, i) => value[i] ?? '');
  const set = (i: number, ch: string) => {
    const next = (value.slice(0, i) + ch + value.slice(i + 1)).replace(/\D/g, '').slice(0, length);
    onChange(next);
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (chars[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) { onChange(value.slice(0, i - 1) + value.slice(i)); refs.current[i - 1]?.focus(); }
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    onChange(digits);
    refs.current[Math.min(digits.length, length - 1)]?.focus();
  };
  return (
    <div role="group" aria-label={label} className={cn('flex gap-2', error && 'animate-[shake_300ms]')}>
      {chars.map((c, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1}
          aria-label={`${label} digit ${i + 1} of ${length}`} value={c} disabled={disabled} autoFocus={autoFocus && i === 0}
          onChange={(e) => { const ch = e.target.value.replace(/\D/g, '').slice(-1); if (!ch) return; set(i, ch); if (i < length - 1) refs.current[i + 1]?.focus(); }}
          onKeyDown={(e) => onKey(i, e)} onPaste={onPaste}
          className={cn('tabular w-full min-w-0 rounded-2xl bg-field text-center font-extrabold text-ink outline-none caret-green',
            large ? 'h-[72px] text-[30px]' : 'h-[60px] text-[24px]',
            'focus:shadow-[inset_0_0_0_2.5px_var(--color-green)]', error && 'bg-danger-bg shadow-[inset_0_0_0_2px_var(--color-danger)]')} />
      ))}
    </div>
  );
}
