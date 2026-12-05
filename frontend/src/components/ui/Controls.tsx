import { useId, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/format';

export function Switch({ checked, onChange, label, description, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean; id?: string }) {
  const auto = useId(); const fid = id ?? auto;
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={fid} className="text-[15px] font-semibold text-ink">{label}</label>
        {description && <p className="text-[13px] text-ink-3">{description}</p>}
      </div>
      <button id={fid} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative h-[30px] w-[50px] shrink-0 rounded-full before:absolute before:-inset-x-1 before:-inset-y-2 transition-colors duration-200 disabled:opacity-40', checked ? 'bg-green' : 'bg-[#DCDCE0]')}>
        <span aria-hidden className={cn('absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow-[0_2px_4px_rgb(0_0_0/.2)] transition-transform duration-[240ms] [transition-timing-function:var(--ease-spring)]', checked && 'translate-x-5')} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label, className }: { options: Array<{ value: T; label: ReactNode }>; value: T; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-2xl bg-field p-1', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('min-h-11 flex-1 rounded-xl px-4 text-[14px] font-semibold whitespace-nowrap transition-colors', value === o.value ? 'bg-tile text-ink shadow-segment' : 'text-ink-3')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-start gap-3 py-1">
      <span className="relative mt-0.5 inline-flex size-6 shrink-0">
        <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer absolute inset-0 cursor-pointer opacity-0" />
        <span aria-hidden className={cn('flex size-6 items-center justify-center rounded-[8px] transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-green', checked ? 'bg-green text-white' : 'bg-tile shadow-[inset_0_0_0_2px_#C7C7CC]')}>
          {checked && <Check className="size-4 stroke-3" />}
        </span>
      </span>
      <label htmlFor={id} className="-my-1 flex min-h-11 flex-1 cursor-pointer flex-col justify-center">
        <span className="text-[15px] font-semibold text-ink">{label}</span>
        {description && <span className="block text-[13px] text-ink-3">{description}</span>}
      </label>
    </div>
  );
}

export function RadioGroup<T extends string>({ name, options, value, onChange, label }: { name: string; options: Array<{ value: T; label: ReactNode; description?: ReactNode }>; value: T | null; onChange: (v: T) => void; label: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-[14px] font-bold text-ink">{label}</legend>
      {options.map((o) => (
        <label key={o.value} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
          <span aria-hidden className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-green', value === o.value ? 'bg-green' : 'bg-tile shadow-[inset_0_0_0_2px_#C7C7CC]')}>
            {value === o.value && <span className="size-2.5 rounded-full bg-white" />}
          </span>
          <span><span className="text-[15px] font-semibold text-ink">{o.label}</span>{o.description && <span className="block text-[13px] text-ink-3">{o.description}</span>}</span>
        </label>
      ))}
    </fieldset>
  );
}
