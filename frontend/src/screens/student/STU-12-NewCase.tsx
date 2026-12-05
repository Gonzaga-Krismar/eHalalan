// STU-12 · File a complaint or recount request · /me/cases/new · P2
// Purpose: send ELECOM a complaint or a recount request. Gets a reference number.
// Permission: signed-in student. API: submitMyCase, listElections.
import { useState } from 'react';
import { Button, PageHeader, RadioGroup, SelectField, TextArea, Tile } from '@/components/ui';
import { ConfirmDialog, useToast } from '@/components/patterns';
import { StepList } from '@/components/patterns/student';
import { useApi } from '@/lib/useApi';
import { getElection, listElections, submitMyCase } from '@/mock/api';
import { Link, navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function NewCase(_: ScreenProps) {
  const els = useApi(() => listElections(), []);
  const toast = useToast();
  const [type, setType] = useState<'complaint' | 'recount'>('complaint');
  const [eid, setEid] = useState('el-ssc-2027');
  const pos = useApi(() => getElection(eid), [eid]);
  const [pid, setPid] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const check = () => { if (text.trim().length < 20) { setErr('Please tell us what happened (at least 20 characters).'); return; } setErr(null); setOpen(true); };
  const send = async () => {
    const r = await submitMyCase({ type, election_id: eid, position_id: pid || undefined, description: text });
    if (!r.ok) return r.error.message;
    toast({ title: 'Received', body: `Reference ${r.data.reference}. ELECOM will send a notice with the next step.`, tone: 'success' });
    navigate('/me/cases');
    return true;
  };
  const elections = (els.data ?? []).filter((e) => e.event_id);
  return (
    <div data-screen="STU-12" className="mx-auto max-w-[640px] lg:max-w-[960px]">
      <PageHeader eyebrow="My cases" title="File a complaint or recount request" />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-8">
        <Tile pad="lg" className="flex flex-col gap-4">
          <RadioGroup name="ctype" label="What do you want to file?" value={type} onChange={setType}
            options={[{ value: 'complaint', label: 'A complaint', description: 'Something broke the election rules.' }, { value: 'recount', label: 'A recount request', description: 'Ask to count one position again after results.' }]} />
          <SelectField label="Election" value={eid} onChange={(e) => { setEid(e.target.value); setPid(''); }}>{elections.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</SelectField>
          <SelectField label="Position" optional value={pid} onChange={(e) => setPid(e.target.value)}>
            <option value="">Not about one position</option>{(pos.data?.positions ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>
          <TextArea label="What happened?" value={text} onChange={(e) => setText(e.target.value)} error={err} helper="At least 20 characters. Say who, where and when. ELECOM keeps this private until a decision." />
          <Button variant="primary" size="lg" full onClick={check}>Review and send</Button>
          <Link to="/me/cases" className="inline-flex min-h-11 items-center justify-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Cancel</Link>
        </Tile>
        <StepList label="After you send" steps={[
          { title: 'You get a reference number' },
          { title: 'ELECOM sends a notice with the next step' },
          { title: 'Follow it under My cases' },
        ]} />
      </div>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} onConfirm={send} title={`Send your ${type === 'recount' ? 'recount request' : 'complaint'}?`}
        body="ELECOM will receive it and you can't edit it after sending. You can follow its progress under My cases." confirmLabel="Send" confirmingLabel="Sending…" />
    </div>
  );
}
