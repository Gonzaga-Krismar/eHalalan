import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronDown, CircleAlert, Search } from 'lucide-react';
import { cn } from '@/lib/format';

interface FieldWrapProps { label: ReactNode; helper?: ReactNode; error?: string | null; optional?: boolean; id: string; children: ReactNode; className?: string }
function FieldWrap({ label, helper, error, optional, id, children, className }: FieldWrapProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[14px] font-bold text-ink">{label}{optional && <span className="font-medium text-ink-3"> (optional)</span>}</label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="flex items-center gap-1.5 text-[13px] font-semibold text-danger-fg"><CircleAlert className="size-4 shrink-0" aria-hidden />{error}</p>
      ) : helper ? <p id={`${id}-help`} className="text-[12px] text-ink-3">{helper}</p> : null}
    </div>
  );
}

const inputCls = (error?: string | null) => cn(
  'w-full rounded-input bg-field px-4 text-[16px] text-ink placeholder:text-ink-4 outline-none transition-shadow',
  'focus:shadow-[inset_0_0_0_2px_var(--color-green)] read-only:opacity-80 disabled:opacity-50',
  error && 'bg-danger-bg shadow-[inset_0_0_0_2px_var(--color-danger)]',
);

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> { label: ReactNode; helper?: ReactNode; error?: string | null; optional?: boolean; wrapClassName?: string }
export function TextField({ label, helper, error, optional, id, wrapClassName, className, ...rest }: TextFieldProps) {
  const auto = useId(); const fid = id ?? auto;
  return (
    <FieldWrap label={label} helper={helper} error={error} optional={optional} id={fid} className={wrapClassName}>
      <input id={fid} aria-invalid={!!error || undefined} aria-describedby={error ? `${fid}-err` : helper ? `${fid}-help` : undefined}
        className={cn(inputCls(error), 'h-[50px]', className)} {...rest} />
    </FieldWrap>
  );
}

export function TextArea({ label, helper, error, optional, id, wrapClassName, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; helper?: ReactNode; error?: string | null; optional?: boolean; wrapClassName?: string }) {
  const auto = useId(); const fid = id ?? auto;
  return (
    <FieldWrap label={label} helper={helper} error={error} optional={optional} id={fid} className={wrapClassName}>
      <textarea id={fid} aria-invalid={!!error || undefined} className={cn(inputCls(error), 'min-h-28 py-3', className)} {...rest} />
    </FieldWrap>
  );
}

export function SelectField({ label, helper, error, optional, id, wrapClassName, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: ReactNode; helper?: ReactNode; error?: string | null; optional?: boolean; wrapClassName?: string }) {
  const auto = useId(); const fid = id ?? auto;
  return (
    <FieldWrap label={label} helper={helper} error={error} optional={optional} id={fid} className={wrapClassName}>
      <div className="relative">
        <select id={fid} aria-invalid={!!error || undefined} className={cn(inputCls(error), 'h-[50px] cursor-pointer appearance-none pr-11', className)} {...rest}>{children}</select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-[18px] -translate-y-1/2 text-green" aria-hidden />
      </div>
    </FieldWrap>
  );
}

/** Search input with a bare icon; label is visually hidden but present. */
export function SearchField({ label = 'Search', className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const id = useId();
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-green" aria-hidden />
      <input id={id} type="search" className={cn(inputCls(), 'h-11 pl-11')} {...rest} />
    </div>
  );
}

/** Error summary at the top of a form, linking to each field (WCAG). */
export function ErrorSummary({ errors, title = 'Please fix these first' }: { errors: Array<{ id: string; message: string }>; title?: string }) {
  if (!errors.length) return null;
  return (
    <div role="alert" className="rounded-[18px] bg-danger-bg p-4 text-danger-fg">
      <p className="flex items-center gap-2 font-bold"><CircleAlert className="size-5" aria-hidden />{title}</p>
      <ul className="mt-2 list-disc pl-9 text-[14px]">
        {errors.map((e) => <li key={e.id}><a className="underline underline-offset-2" href={`#${e.id}`} onClick={(ev) => { ev.preventDefault(); document.getElementById(e.id)?.focus(); }}>{e.message}</a></li>)}
      </ul>
    </div>
  );
}
