// REG-05 · Exceptions queue · /console/registry/exceptions · P2
// Purpose: fix registration problems one student at a time, after an ID check.
// Permission: Registry · Manage. API: listExceptions, resolveException.
import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import { PageHeader, Tile, Button, TextField, SelectField, Checkbox, Callout } from '@/components/ui';
import { ScreenState, Dialog, EmptyState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { cn } from '@/lib/format';
import { listExceptions, resolveException, type ExceptionItem } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

export default function Exceptions(_props: ScreenProps) {
  const q = useApi(() => listExceptions(), []);
  const toast = useToast();
  const [sel, setSel] = useState<string | null>(null);
  const [item, setItem] = useState<ExceptionItem | null>(null);
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const open = (i: ExceptionItem) => { setItem(i); setChecked(false); setEmail(''); setErrs({}); };
  const fix = async () => {
    if (!item) return;
    setBusy(true);
    const r = await resolveException({ student_id: item.student_id, action: 'fix', id_checked: checked, new_email: email.trim() || undefined });
    setBusy(false);
    if (!r.ok) { setErrs(r.error.fields ?? { form: r.error.message }); return; }
    toast({ title: `${r.data.name} fixed`, body: 'They are Waiting for a desk approval again.' });
    setItem(null);
  };

  return (
    <div data-screen="REG-05">
      <PageHeader eyebrow="Voter Registry" title="Exceptions" sub="Students who are stuck. Check their CMU ID, then fix one at a time." />
      <ScreenState q={q} empty={(d) => d.total === 0} emptyView={<Tile><EmptyState icon={<UserCheck />} title="Nothing needs attention" body="Every registration problem has been fixed." /></Tile>}>{(d) => {
        const g = d.groups.find((x) => x.key === sel) ?? d.groups[0];
        const many = d.groups.length > 1;
        return (
          <div className={cn(many ? 'flex flex-col gap-4 lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-5' : 'max-w-3xl')}>
            {many && (
              <>
                <div className="lg:hidden">
                  <SelectField label="Problem" className="bg-tile" value={g.key} onChange={(e) => setSel(e.target.value)}>
                    {d.groups.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </SelectField>
                </div>
                <nav aria-label="Problems" className="hidden rounded-tile bg-tile p-3 lg:block">
                  <h2 className="mb-1 px-3 text-[13px] font-semibold text-ink-3">{d.scope_college ?? 'All colleges'}</h2>
                  <ul>
                    {d.groups.map((x) => (
                      <li key={x.key}><button type="button" aria-current={g.key === x.key ? 'true' : undefined} onClick={() => setSel(x.key)}
                        className={cn('press flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-left text-[15px]', g.key === x.key ? 'bg-green-light font-bold text-green-dark' : 'font-medium text-ink-2 hover:bg-field')}>
                        <span>{x.name}</span><span className="tabular text-[13px]">{x.count}</span></button></li>
                    ))}
                  </ul>
                </nav>
              </>
            )}
            <Tile aria-labelledby="grp-h">
              <h2 id="grp-h" className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">{g.label}</h2>
              <p className="max-w-[68ch] text-[14px] text-ink-3">{g.fix}{!many && d.scope_college ? ` · ${d.scope_college} only` : ''}</p>
              <ul className="mt-2 divide-y divide-hairline">
                {g.items.map((i, n) => (
                  <li key={i.student_id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4">
                    <div className="min-w-0 flex-1"><p className="font-bold text-ink">{i.name}</p>
                      <p className="tabular text-[13px] text-ink-3">{i.masked_id} · {i.college_name} · {i.program}, year {i.year_level}</p></div>
                    <div className="flex items-center justify-between gap-4 md:justify-end">
                      <Button variant="text" to={`/console/registry/help/${i.student_id}`}>Student help<span className="sr-only"> for {i.name}</span></Button>
                      <Button variant={n === 0 ? 'primary' : 'tonal'} className="min-w-24" onClick={() => open(i)} aria-label={`Fix ${i.name}`}>Fix</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Tile>
          </div>
        );
      }}</ScreenState>
      <Dialog open={!!item} onClose={() => setItem(null)} title={item ? `Fix ${item.name}` : ''}
        footer={<><Button variant="secondary" className="bg-field" onClick={() => setItem(null)}>Cancel</Button><Button loading={busy} loadingText="Fixing…" onClick={() => void fix()}>Fix this case</Button></>}>
        {item && (
          <div className="flex flex-col gap-4">
            <p className="text-[14px] text-ink-3">Ask for the student’s CMU ID first. After the fix they go back to Waiting and can be approved at the desk.</p>
            <Checkbox checked={checked} onChange={setChecked} label="I checked their CMU ID" />
            {errs.id_checked && <p role="alert" className="-mt-2 text-[13px] font-semibold text-danger-fg">{errs.id_checked}</p>}
            <TextField label="New email" optional type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.new_email} helper="We send a new code to this address." />
            {errs.form && <Callout tone="error">{errs.form}</Callout>}
          </div>
        )}
      </Dialog>
    </div>
  );
}
