// INF-06 · News editor · /console/info/news/:id · P2
// Purpose: write, preview, publish and copy a post for Facebook. Permission: Info·Manage (Publish needs Info·Approve).
// API: getConsoleNews, saveNews, publishNews, listConsoleElections.
import { useEffect, useState } from 'react';
import { ArrowLeft, Copy } from 'lucide-react';
import { PageHeader, Tile, Button, TextField, TextArea, SelectField, Switch, Callout, Segmented } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getConsoleNews, saveNews, publishNews, listConsoleElections, useSession } from '@/mock/api';
import { navigate } from '@/lib/router';
import { hasPerm } from '@/mock/rules';
import type { NewsPost } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const BLANK: NewsPost = { id: '', slug: '', title: '', category: 'announcement', election_id: 'el-ssc-2027', excerpt: '', body: '', pinned: false, status: 'draft', author_id: '' };

export default function NewsEditor({ params }: ScreenProps) {
  const isNew = params.id === 'new';
  const q = useApi(() => (isNew ? Promise.resolve({ ok: true as const, data: BLANK }) : getConsoleNews(params.id)), [params.id]);
  return (
    <div data-screen="INF-06">
      <Button variant="text" to="/console/info/news" icon={<ArrowLeft className="size-4" aria-hidden />}>All news</Button>
      <PageHeader eyebrow="Info · News" title={isNew ? 'New post' : 'Edit post'} />
      <ScreenState q={q}>{(p) => <Editor post={p} isNew={isNew} />}</ScreenState>
    </div>
  );
}

function Editor({ post, isNew }: { post: NewsPost; isNew: boolean }) {
  const { perms } = useSession();
  const toast = useToast();
  const els = useApi(() => listConsoleElections(), []);
  const [f, setF] = useState(post);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  useEffect(() => setF(post), [post]);
  const canManage = hasPerm(perms, 'info', 'manage');
  const canPublish = hasPerm(perms, 'info', 'approve');
  const published = f.status === 'published';

  const save = async (): Promise<NewsPost | null> => {
    setBusy(true); setErrors({});
    const r = await saveNews({ ...f, id: isNew && !f.id ? undefined : f.id });
    setBusy(false);
    if (!r.ok) { setErrors(r.error.fields ?? {}); toast({ title: r.error.message, tone: 'error' }); return null; }
    setF(r.data); return r.data;
  };
  const onSave = async () => { const p = await save(); if (p) { toast({ title: 'Draft saved', tone: 'success' }); if (isNew) navigate(`/console/info/news/${p.id}`, { replace: true }); } };
  const fbText = `${f.title}\n\n${f.body}\n\nRead more at ehalalan.cmu.edu.ph/news`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(fbText); } catch { /* clipboard may be blocked in preview */ }
    toast({ title: 'Copied for Facebook', body: 'Paste it into your post.', tone: 'success' });
  };

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
      <Tile className="lg:col-span-8">
        <div className="mb-4">
          <Segmented label="Edit or preview" value={view} onChange={setView} options={[{ value: 'edit', label: 'Edit' }, { value: 'preview', label: 'Preview' }]} />
        </div>
        {view === 'edit' ? (
          <div className="flex flex-col gap-4">
            <TextField label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} error={errors.title} disabled={!canManage} />
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as NewsPost['category'] })} disabled={!canManage}>
                {['announcement', 'resolution', 'meeting', 'results', 'notice'].map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
              </SelectField>
              <SelectField label="Election" value={f.election_id ?? ''} onChange={(e) => setF({ ...f, election_id: e.target.value || null })} disabled={!canManage}>
                <option value="">All elections</option>
                {els.data?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </SelectField>
            </div>
            <TextArea label="Body" className="min-h-48" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} error={errors.body} disabled={!canManage} />
            <Switch label="Pin to the top of the news page" checked={f.pinned} onChange={(v) => setF({ ...f, pinned: v })} disabled={!canManage} />
          </div>
        ) : (
          <article aria-label="Preview">
            <p className="text-[13px] font-semibold text-green">{f.category[0].toUpperCase() + f.category.slice(1)}</p>
            <h2 className="mt-1 text-[24px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{f.title || 'Untitled post'}</h2>
            <p className="mt-3 text-[16px] leading-7 whitespace-pre-line text-ink-2">{f.body || 'Nothing written yet.'}</p>
          </article>
        )}
      </Tile>
      <div className="flex flex-col gap-3 lg:sticky lg:top-4 lg:col-span-4 lg:gap-4">
        <Tile>
          <h2 className="text-[18px] font-extrabold text-ink">{published ? 'Published' : 'Draft'}</h2>
          <p className="mb-3 text-[14px] text-ink-3">{published ? 'Everyone can read this post. Saved changes show right away.' : 'Only staff can see it until you publish.'}</p>
          {!canManage && <Callout tone="info" className="mb-3">You can read this post. Editing needs Info · Manage.</Callout>}
          <div className="flex flex-col gap-2">
            {canManage && <Button variant={published || !canPublish ? 'primary' : 'tonal'} full onClick={onSave} loading={busy} loadingText="Saving…">{published ? 'Save changes' : 'Save draft'}</Button>}
            {canPublish && !published && <Button full disabled={isNew && !f.id} onClick={() => setConfirm(true)}>Publish</Button>}
            {!canPublish && !published && canManage && <p className="text-[13px] text-ink-3">Publishing needs Info · Approve. Ask your ELECOM head.</p>}
            <Button variant="secondary" full icon={<Copy className="size-[18px]" />} onClick={copy} disabled={!f.title}>Copy for Facebook</Button>
          </div>
        </Tile>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Publish this post?" body="Everyone can read it on the public news page right away." confirmLabel="Publish"
        onConfirm={async () => {
          const saved = await save(); if (!saved) return 'Fix the highlighted fields first.';
          const r = await publishNews({ id: saved.id });
          if (!r.ok) return r.error.message;
          setF(r.data); toast({ title: 'Published', body: 'The post is live on the news page.', tone: 'success' }); return true;
        }} />
    </div>
  );
}
