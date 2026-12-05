import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { cn, override } from '@/lib/format';
import { Link } from '@/lib/router';

export type ButtonVariant = 'primary' | 'tonal' | 'secondary' | 'destructive' | 'onHero' | 'onHeroGhost' | 'text';
export type ButtonSize = 'lg' | 'md' | 'sm';

const base = 'press inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap select-none transition-[opacity,transform,background-color] disabled:cursor-not-allowed aria-disabled:cursor-not-allowed';
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-green text-white rounded-full hover:brightness-110',
  tonal: 'bg-green-light text-green-dark rounded-full hover:brightness-[.97]',
  secondary: 'bg-tile text-green rounded-full hover:bg-tile-sunk',
  destructive: 'bg-field text-danger-fg rounded-full hover:brightness-[.97]',
  onHero: 'bg-white text-[#0B3F24] rounded-2xl hover:bg-white/95',
  onHeroGhost: 'bg-white/15 text-white rounded-full hover:bg-white/25',
  text: 'text-green rounded-xl px-1 min-h-11 hover:underline underline-offset-4',
};
const sizes: Record<ButtonSize, string> = {
  lg: 'h-[52px] px-6 text-[16px]',
  md: 'h-11 px-5 text-[15px]',
  sm: 'h-11 px-4 text-[14px] md:h-9',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** shows a spinner and this text, e.g. "Approving…" */
  loading?: boolean;
  loadingText?: string;
  icon?: ReactNode;
  arrow?: boolean;
  full?: boolean;
  /** render as a link */
  to?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, loadingText, icon, arrow, full, to, className, children, disabled, ...rest }, ref,
) {
  // "main-action" lets pop-up messages keep clear of the view's main button on phones (see Toast)
  const cls = override(cn(base, (variant === 'primary' || variant === 'onHero') && 'main-action', variants[variant], variant !== 'text' && sizes[size], full && 'w-full', (disabled || loading) && 'opacity-40'), className);
  const content = (
    <>
      {loading ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : icon}
      <span>{loading && loadingText ? loadingText : children}</span>
      {arrow && !loading && <ArrowRight className="size-[18px]" aria-hidden />}
    </>
  );
  if (to && !disabled) return <Link to={to} className={cls}>{content}</Link>;
  return (
    <button ref={ref} type="button" className={cls} disabled={disabled} aria-disabled={disabled || loading || undefined} aria-busy={loading || undefined} {...rest}
      onClick={loading ? undefined : rest.onClick}>
      {content}
    </button>
  );
});

export function IconButton({ label, children, className, tone = 'white', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: 'white' | 'field' }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={cn('press inline-flex size-11 items-center justify-center rounded-full text-green', tone === 'white' ? 'bg-tile' : 'bg-field', className)} {...rest}>
      {children}
    </button>
  );
}
