// CNS-03 · Application review · /console/candidacy/applications/:id · P1
// Purpose: decide fairly with a checklist: documents, deficiency notice, recommend, approve (n of N), deny, extend.
// Layout: one "Next step" panel (first on phone, beside the documents on desktop) holds the single primary action;
// only actions that are possible right now are shown on each document.
// Permission: Candidacy·Manage (scoped to the election/college). API: getApplication, setDocumentStatus, sendDeficiencyNotice,
// extendDeadline, recommend, approveApplication, denyApplication.
import { useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronDown, CircleCheck, Circle, CircleDashed, Eye, FileText, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile, Pill, Button, Callout, APPLICATION_PILL, DOCUMENT_PILL, TextField, TextArea, Checkbox } from '@/components/ui';
import { ScreenState, Dialog, ConfirmDialog, useToast } from '@/components/patterns';
import { ReasonDialog } from '@/components/patterns/screening';
import { useApi } from '@/lib/useApi';
import { getApplication, listApplications, setDocumentStatus, sendDeficiencyNotice, extendDeadline, recommend, approveApplication, denyApplication } from '@/mock/api';
import { cn, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

type Data = Extract<Awaited<ReturnType<typeof getApplication>>, { ok: true }>['data'];

const DEFAULT_FIX = '2027-04-09T17:00';
const toIso = (local: string) => `${local}:00+08:00`;

export default function ApplicationReview({ params }: ScreenProps) {
  const id = params.id;
  const q = useApi(() => getApplication(id), [id]);
  return (
    <div data-screen="CNS-03">
      <Button variant="text" to="/console/candidacy/queue" icon={<ArrowLeft className="size-4" aria-hidden />}>Screening queue</Button>
      {/* Loading, not found and server down still need the page title. "No access" brings its own. */}
      {!q.data && !(q.status === 'error' && (q.error.status === 401 || q.error.status === 403)) && <PageHeader title="Application" />}
      <ScreenState q={q}>{(d) => <Review key={id} d={d as Data} />}</ScreenState>
    </div>
  );
}

function Review({ d }: { d: Data }) {
  const toast = useToast();
  const id = d.application.id;
  const [viewing, setViewing] = useState<string | null>(null);
  const [fixDoc, setFixDoc] = useState<string | null>(null);
  const [fixNote, setFixNote] = useState('');
  const [notice, setNotice] = useState(false);
  const [extend, setExtend] = useState(false);
  const [deny, setDeny] = useState(false);
  const [approve, setApprove] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [more, setMore] = useState(false);
  const queue = useApi(() => listApplications(), []);

  const open = d.can_decide;
  const editable = ['filed', 'under_review', 'needs_fixing'].includes(d.status) && !d.locked;
  const accepted = d.documents.filter((x) => x.status === 'accepted').length;
  const allAccepted = accepted === d.documents.length;
  const flagged = d.documents.filter((x) => x.status === 'needs_fixing');
  const unchecked = d.documents.filter((x) => x.status === 'uploaded');
  const missing = d.documents.filter((x) => x.status === 'missing');
  const pill = APPLICATION_PILL[d.status];
  const nextApp = queue.data?.find((r) => r.id !== id && ['filed', 'under_review'].includes(r.status));

  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: { message: string } }>, success: { title: string; body?: string }) => {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    if (res.ok) toast({ ...success, tone: 'success' }); else toast({ title: "That didn't work", body: res.error?.message, tone: 'error' });
    return res.ok;
  };

  const openDoc = (rid: string) => {
    setViewing(rid);
    requestAnimationFrame(() => { const el = document.getElementById(`doc-${rid}`); el?.scrollIntoView({ block: 'start' }); el?.focus({ preventScroll: true }); });
  };
  const accept = async (rid: string) => {
    const ok = await run(`acc-${rid}`, () => setDocumentStatus({ application_id: id, requirement_id: rid, status: 'accepted' }), { title: 'Document accepted' });
    // Checking one after another: move to the next unchecked document.
    if (ok && viewing === rid) { const nx = unchecked.find((x) => x.requirement.id !== rid); if (nx) openDoc(nx.requirement.id); else setViewing(null); }
  };

  const nextButton = (variant: 'primary' | 'tonal') => nextApp
    ? <Button full size="lg" variant={variant} arrow to={`/console/candidacy/applications/${nextApp.id}`}>Next application</Button>
    : <Button full size="lg" variant={variant} to="/console/candidacy/queue">Back to screening queue</Button>;
  const extendButton = (variant: 'primary' | 'secondary') => <Button full variant={variant} size={variant === 'primary' ? 'lg' : 'md'} className={variant === 'secondary' ? 'bg-field' : undefined} onClick={() => setExtend(true)}>Extend deadline</Button>;
  const denyButton = <Button full variant="destructive" onClick={() => setDeny(true)}>Deny</Button>;
  const noticeButton = (variant: 'primary' | 'tonal') => <Button full variant={variant} size={variant === 'primary' ? 'lg' : 'md'} onClick={() => setNotice(true)}>Send deficiency notice</Button>;

  // The one next step, in plain words, with at most one main button.
  let step: { title: string; text: ReactNode; main?: ReactNode; others: ReactNode[] };
  if (d.locked) step = { title: 'Read only', text: 'The ballot is locked. This application can no longer change.', main: nextButton('tonal'), others: [] };
  else if (open) {
    const rec = <Button full variant="secondary" className="bg-field" disabled={!allAccepted || !!d.recommended_by} loading={busy === 'rec'} loadingText="Saving"
      onClick={() => run('rec', () => recommend({ application_id: id }), { title: 'Recommended for approval' })}>{d.recommended_by ? 'Recommended' : 'Recommend'}</Button>;
    if (d.my_approved) step = { title: 'Waiting for another approver', text: 'You already approved this.', main: <><Button full size="lg" disabled>Approve</Button>{nextButton('tonal')}</>, others: [noticeButton('tonal'), denyButton] };
    else if (flagged.length) step = { title: 'Tell the candidate what to fix', text: `${flagged.length} ${flagged.length === 1 ? 'document is' : 'documents are'} marked as needing a fix.${unchecked.length ? ` ${unchecked.length} still to check.` : ''}`, main: noticeButton('primary'), others: [rec, denyButton] };
    else if (unchecked.length) step = { title: 'Check the documents', text: `${unchecked.length} still to check. You can approve after every document is accepted.`, main: <Button full size="lg" onClick={() => openDoc(unchecked[0].requirement.id)}>Check next document</Button>, others: [noticeButton('tonal'), rec, denyButton] };
    else if (missing.length) step = { title: 'A document is missing', text: `${missing.length} required ${missing.length === 1 ? 'document was' : 'documents were'} not uploaded, so this cannot be approved yet.`, others: [noticeButton('tonal'), denyButton] };
    else step = { title: 'Decide', text: 'Every document is accepted.', main: <Button full size="lg" onClick={() => setApprove(true)}>Approve</Button>, others: [rec, noticeButton('tonal'), denyButton] };
  } else if (d.status === 'needs_fixing') step = { title: 'Waiting for the candidate', text: <>They have until {d.application.fix_by ? fmtDateTime(d.application.fix_by) : 'the fix-by date'} to fix {flagged.length || 'the flagged'} document{flagged.length === 1 ? '' : 's'}.</>, main: nextButton('primary'), others: [extendButton('secondary')] };
  else if (d.status === 'not_fixed') step = { title: 'The fix-by date passed', text: 'Extend the deadline or deny the application.', main: extendButton('primary'), others: [denyButton] };
  else if (d.status === 'approved') step = { title: 'Approved online', text: <>Waiting for the hardcopy by {fmtDateTime(d.hardcopy_deadline)} at {d.hardcopy_venue}.</>, main: nextButton('primary'), others: [<Button full variant="tonal" to="/console/candidacy/hardcopy">Open the hardcopy desk</Button>, extendButton('secondary')] };
  else if (d.status === 'hardcopy_not_received') step = { title: 'Hardcopy not received', text: 'Extend the deadline or deny the application.', main: extendButton('primary'), others: [<Button full variant="tonal" to="/console/candidacy/hardcopy">Open the hardcopy desk</Button>, denyButton] };
  else if (d.status === 'official') step = { title: 'Official candidate', text: 'The hardcopy was received and registration is approved. Nothing more to do.', main: nextButton('primary'), others: [] };
  else if (d.status === 'denied') step = { title: 'Denied', text: d.application.denial_reason ?? 'No reason recorded.', main: nextButton('primary'), others: [] };
  else step = { title: pill.label, text: 'There is nothing to decide on this application.', main: nextButton('primary'), others: [] };

  return (
    <>
      <PageHeader eyebrow={<>Application <span className="tabular">{d.reference}</span> · {d.election.short_name}</>} title={d.person.name}
        sub={`${d.position.name} · ${d.party?.name ?? 'Independent'}`} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5">
        <aside className="lg:sticky lg:top-4 lg:order-2">
          <Tile aria-labelledby="step-h">
            <Pill tone={pill.tone}>{pill.label}</Pill>
            <h2 id="step-h" className="mt-3 text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{step.title}</h2>
            <p className="mt-1 text-[15px] text-ink-3" aria-live="polite">{step.text}</p>
            {step.main && <div className="mt-4 flex flex-col gap-2">{step.main}</div>}
            <dl className="mt-4 divide-y divide-hairline border-t border-hairline text-[14px]">
              <div className="flex justify-between gap-3 py-2"><dt className="text-ink-3">Documents accepted</dt><dd className="tabular font-bold text-ink">{accepted} of {d.documents.length}</dd></div>
              <div className="py-2">
                <div className="flex justify-between gap-3"><dt className="text-ink-3">Approvals</dt><dd className="tabular font-bold text-ink">{d.approvals.length} of {d.approvals_required}</dd></div>
                {d.approvals.map((a) => <dd key={a.by} className="text-[13px] text-ink-2">{a.name} approved, <span className="tabular text-ink-3">{fmtDateTime(a.at)}</span></dd>)}
                {d.recommended_by && <dd className="text-[13px] text-ink-3">Recommended by {d.recommended_by}.</dd>}
              </div>
            </dl>
            {d.approvals_required === 1 && open && <Callout tone="warning" className="mt-1">Only one approval is required for this election.</Callout>}
            {step.others.length > 0 && (
              <>
                <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="press mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 text-[14px] font-bold text-green lg:hidden">
                  Other actions<ChevronDown className={cn('size-4', more && 'rotate-180')} aria-hidden />
                </button>
                <div className={cn('flex-col gap-2 lg:mt-3 lg:flex', more ? 'mt-1 flex' : 'hidden')}>{step.others.map((o, i) => <div key={i}>{o}</div>)}</div>
              </>
            )}
          </Tile>
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:order-1">
          <Tile pad="sm" className="md:p-5" aria-labelledby="docs-h">
            <h2 id="docs-h" className="px-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink">Documents</h2>
            <ul className="mt-1 divide-y divide-hairline">
              {d.documents.map((doc) => {
                const r = doc.requirement;
                const StateIcon = doc.status === 'accepted' ? CircleCheck : doc.status === 'needs_fixing' ? TriangleAlert : doc.status === 'missing' ? CircleDashed : Circle;
                const word = doc.status === 'uploaded' ? 'Not checked yet' : DOCUMENT_PILL[doc.status].label;
                const isOpen = viewing === r.id;
                return (
                  <li key={r.id} id={`doc-${r.id}`} tabIndex={-1} aria-label={`${r.name}: ${word}`} className="scroll-mt-4 px-1 py-3 outline-none">
                    <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between md:gap-4">
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{r.name}</p>
                        <p className="text-[13px] break-words text-ink-3">{doc.file_name ?? 'Nothing uploaded yet'}</p>
                        {doc.note && <p className="text-[13px] text-wait-fg">Note: {doc.note}</p>}
                      </div>
                      <p className={cn('flex shrink-0 items-center gap-1.5 text-[14px] font-semibold', doc.status === 'accepted' ? 'text-green' : doc.status === 'needs_fixing' ? 'text-wait-fg' : 'text-ink-2')}><StateIcon className="size-4" aria-hidden />{word}</p>
                    </div>
                    {doc.status !== 'missing' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <Button variant="text" icon={<Eye className="size-4" aria-hidden />} aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'View'} ${r.name}`} onClick={() => setViewing(isOpen ? null : r.id)}>{isOpen ? 'Hide' : 'View'}</Button>
                        {editable && doc.status === 'uploaded' && <>
                          <Button size="sm" variant="tonal" icon={<Check className="size-4" aria-hidden />} loading={busy === `acc-${r.id}`} loadingText="Saving" onClick={() => void accept(r.id)}>Accept</Button>
                          <Button size="sm" variant="secondary" className="bg-field" onClick={() => { setFixDoc(r.id); setFixNote(''); }}>Needs fixing</Button>
                        </>}
                        {editable && doc.status === 'accepted' && isOpen && <Button variant="text" className="text-ink-2!" onClick={() => { setFixDoc(r.id); setFixNote(''); }}>Change to needs fixing</Button>}
                        {editable && doc.status === 'needs_fixing' && <Button variant="text" loading={busy === `acc-${r.id}`} loadingText="Saving" onClick={() => void accept(r.id)}>Accept instead</Button>}
                      </div>
                    )}
                    {isOpen && (
                      <div className="mt-2 flex aspect-[4/3] max-h-72 w-full flex-col items-center justify-center gap-2 rounded-card bg-tile-sunk px-4 text-center text-ink-3" role="img" aria-label={`Preview placeholder for ${r.name}`}>
                        <FileText className="size-10" aria-hidden />
                        <p className="text-[14px] font-semibold break-all text-ink-2">{doc.file_name}</p>
                        <p className="max-w-xs text-[13px]">Document viewer placeholder. The real app shows the private file here.</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Tile>

          <Tile pad="sm" className="divide-y divide-hairline md:px-5">
            <Fold title="About the applicant">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
                <dt className="text-ink-3">Student ID</dt><dd className="tabular text-ink-2">{d.person.student_id ?? '—'}</dd>
                <dt className="text-ink-3">College</dt><dd className="text-ink-2">{d.college_name ?? '—'}</dd>
                <dt className="text-ink-3">Program</dt><dd className="text-ink-2">{d.person.program ?? '—'}{d.person.year_level ? `, year ${d.person.year_level}` : ''}</dd>
                <dt className="text-ink-3">Party slate</dt><dd className="text-ink-2">{{ not_applicable: 'Not applicable', waiting: 'Waiting for party', confirmed: 'Confirmed', declined: 'Declined' }[d.application.slate_status]}</dd>
                <dt className="text-ink-3">Contact</dt><dd className="text-ink-2">Prefers {d.contact.preferred}{d.contact.mobile ? `, ${d.contact.mobile}` : ''}</dd>
              </dl>
              <p className="mt-2 text-[13px] text-ink-3">Contact details are for ELECOM only. They are not shown publicly.</p>
            </Fold>
            <Fold title={`History (${d.history.length})`}>
              {d.history.length === 0 ? <p className="text-[14px] text-ink-3">Nothing yet.</p> : (
                <ol className="flex flex-col gap-2.5">
                  {d.history.map((h, i) => (
                    <li key={i} className="text-[14px]">
                      <span className="tabular block text-[13px] text-ink-3">{fmtDateTime(h.at)}</span>
                      <span className="block max-w-[68ch] text-ink-2">{h.text}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Fold>
          </Tile>
        </div>
      </div>

      {/* Needs fixing note */}
      <Dialog open={!!fixDoc} onClose={() => setFixDoc(null)} title="What needs fixing?"
        footer={<><Button variant="secondary" className="bg-field" onClick={() => setFixDoc(null)}>Cancel</Button><Button disabled={!fixNote.trim()} loading={busy === 'fix'} loadingText="Saving" onClick={async () => { if (await run('fix', () => setDocumentStatus({ application_id: id, requirement_id: fixDoc!, status: 'needs_fixing', note: fixNote }), { title: 'Marked as needs fixing', body: 'Send a deficiency notice when you have flagged everything.' })) setFixDoc(null); }}>Save note</Button></>}>
        <TextArea label="Note for the candidate" rows={3} value={fixNote} onChange={(e) => setFixNote(e.target.value)} helper="Say what is wrong and what to upload instead." />
      </Dialog>

      <NoticeDialog open={notice} onClose={() => setNotice(false)} d={d} onSend={async (items, note, fix_by) => {
        const ok = await run('notice', () => sendDeficiencyNotice({ application_id: id, items, note, fix_by }), { title: 'Deficiency notice sent', body: `${d.person.name} was emailed. Status is now Needs fixing.` });
        return ok;
      }} />

      <ExtendDialog open={extend} onClose={() => setExtend(false)} onSave={(fix_by, reason) => run('ext', () => extendDeadline({ application_id: id, fix_by, reason }), { title: 'Deadline extended', body: `New deadline: ${fmtDateTime(fix_by)}` })} />

      <ConfirmDialog open={approve} onClose={() => setApprove(false)} title={`Approve ${d.person.name}?`} confirmLabel="Approve" confirmingLabel="Approving"
        body={d.approvals.length + 1 >= d.approvals_required ? 'This is the last approval needed. The candidate will be told to bring a hardcopy.' : `This counts as ${d.approvals.length + 1} of ${d.approvals_required} approvals. The application stays under review until the rest approve.`}
        onConfirm={async () => {
          const res = await approveApplication({ application_id: id });
          if (!res.ok) return res.error.message;
          toast({ tone: 'success', title: res.data.approved ? 'Application approved' : `${res.data.approvals} of ${res.data.required} approvals`, body: res.data.approved ? `${d.person.name} was emailed the hardcopy deadline.` : 'Another approver is needed.' });
          return true;
        }} />

      <ReasonDialog open={deny} onClose={() => setDeny(false)} title={`Deny ${d.person.name}?`} confirmLabel="Deny application" label="Reason the candidate will see"
        body="The candidate will see this reason and their application will close."
        onSubmit={async (reason) => {
          const res = await denyApplication({ application_id: id, reason });
          if (!res.ok) return res.error.message;
          toast({ tone: 'success', title: 'Application denied', body: `${d.person.name} was emailed the reason.` });
          return null;
        }} />
    </>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group px-1">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-extrabold text-ink [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="size-4 shrink-0 text-green group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

function NoticeDialog({ open, onClose, d, onSend }: { open: boolean; onClose: () => void; d: Data; onSend: (items: Array<{ requirement_id: string; note: string }>, note: string, fix_by: string) => Promise<boolean> }) {
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [fixBy, setFixBy] = useState(DEFAULT_FIX);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checked = (rid: string, status: string) => sel[rid] ?? status === 'needs_fixing';
  const noteOf = (rid: string, n?: string) => notes[rid] ?? n ?? '';
  const send = async () => {
    const items = d.documents.filter((x) => checked(x.requirement.id, x.status)).map((x) => ({ requirement_id: x.requirement.id, note: noteOf(x.requirement.id, x.note) }));
    if (!items.length) { setErr('Pick at least one document.'); return; }
    if (items.some((i) => !i.note.trim())) { setErr('Add a note for each document you picked.'); return; }
    if (!fixBy) { setErr('Pick a fix-by date.'); return; }
    setBusy(true);
    const ok = await onSend(items, '', toIso(fixBy));
    setBusy(false);
    if (ok) { setErr(null); onClose(); } else setErr('We could not send the notice. Check the fix-by date is in the future.');
  };
  return (
    <Dialog open={open} onClose={onClose} wide title="Send deficiency notice"
      footer={<><Button variant="secondary" className="bg-field" onClick={onClose}>Cancel</Button><Button loading={busy} loadingText="Sending" onClick={send}>Send notice</Button></>}>
      <p className="mb-3">Only the documents you pick will unlock for the candidate. Each needs a note.</p>
      <ul className="flex flex-col gap-2">
        {d.documents.filter((x) => x.status !== 'missing').map((x) => (
          <li key={x.requirement.id} className="rounded-2xl bg-tile-sunk p-3">
            <Checkbox label={x.requirement.name} checked={checked(x.requirement.id, x.status)} onChange={(v) => setSel({ ...sel, [x.requirement.id]: v })} />
            {checked(x.requirement.id, x.status) && <TextField label="Note" value={noteOf(x.requirement.id, x.note)} onChange={(e) => setNotes({ ...notes, [x.requirement.id]: e.target.value })} wrapClassName="mt-1" />}
          </li>
        ))}
      </ul>
      <TextField wrapClassName="mt-4" label="Fix by" type="datetime-local" value={fixBy} onChange={(e) => setFixBy(e.target.value)} helper="Default is Apr 9, 5:00 PM." />
      {err && <p role="alert" className="mt-3 text-[14px] font-semibold text-danger-fg">{err}</p>}
    </Dialog>
  );
}

function ExtendDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (fix_by: string, reason: string) => Promise<boolean> }) {
  const [v, setV] = useState('2027-04-11T17:00');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onClose={onClose} title="Extend the deadline"
      footer={<><Button variant="secondary" className="bg-field" onClick={onClose}>Cancel</Button><Button loading={busy} loadingText="Saving" onClick={async () => { setBusy(true); const ok = await onSave(toIso(v), reason); setBusy(false); if (ok) onClose(); }}>Extend deadline</Button></>}>
      <TextField label="New deadline" type="datetime-local" value={v} onChange={(e) => setV(e.target.value)} />
      <TextField wrapClassName="mt-3" label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} helper="The extension is written to the audit log." />
    </Dialog>
  );
}
