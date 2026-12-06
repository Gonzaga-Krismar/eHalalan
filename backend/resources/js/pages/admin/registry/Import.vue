<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { ArrowRight, Check, FileSpreadsheet, Upload } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Issue = { row: number; values: Record<string, string>; issues: string[]; labels: string[]; resolution: string | null; resolved: boolean };
const props = defineProps<{
    batch: null | {
        id: string;
        file_name: string;
        source: string;
        kind: string;
        status: string;
        total_rows: number;
        imported: number;
        rejected: number;
        duplicates: number;
        processed_rows: number;
        error_report_path: string | null;
        created_at: string;
    };
    analysis?: null | {
        headers: string[];
        mapping: Record<string, string | null>;
        missing: string[];
        total: number;
        ready: number;
        issues: Issue[];
        counts: Record<string, number>;
        unresolved: number;
    };
    fields?: string[];
    history: {
        id: string;
        file_name: string;
        kind: string;
        status: string;
        imported: number;
        rejected: number;
        total_rows: number;
        created_at: string;
    }[];
    voterCount: number;
    frozenAt: string | null;
    dpo: string;
}>();
const upload = useForm<{ file: File | null; source: string; kind: string }>({ file: null, source: 'University Registrar', kind: 'initial' });
const fieldLabel: Record<string, string> = {
    student_id: 'Student ID',
    last_name: 'Last name',
    first_name: 'First name',
    full_name: 'Full name (one column)',
    college: 'College',
    program: 'Program',
    year_level: 'Year level',
    enrollment_status: 'Enrollment status',
};
const required = ['student_id', 'college', 'program', 'year_level', 'enrollment_status'];
const mapping = reactive<Record<string, string | null>>({ ...(props.analysis?.mapping ?? {}) });
const saveMapping = () => router.put(`/admin/registry/import/${props.batch!.id}/mapping`, { mapping }, { preserveScroll: true });
const issueLabel: Record<string, string> = {
    duplicate_id: 'duplicate IDs',
    missing_college: 'missing college',
    unknown_college: 'unknown college',
    invalid_year: 'invalid year level',
    missing_name: 'missing name',
    missing_program: 'missing program',
    missing_status: 'missing status',
    invalid_id: 'invalid ID',
    missing_id: 'missing ID',
};
const drawer = ref(false);
const editing = reactive<Record<number, Record<string, string>>>({});
const resolve = (row: number, action: 'fix' | 'skip' | 'reset', values?: Record<string, string>) =>
    router.put(
        `/admin/registry/import/${props.batch!.id}/resolutions`,
        { row, action, values },
        { preserveScroll: true, preserveState: true, only: ['analysis'] },
    );
const saveFix = (row: number) => {
    resolve(row, 'fix', editing[row]);
    delete editing[row];
};
const dpoOk = ref(false);
const start = () => router.post(`/admin/registry/import/${props.batch!.id}/start`, { dpo_confirmed: dpoOk.value ? 1 : 0 }, { preserveScroll: true });

// Progress while the queued chunks run.
const progress = ref(props.batch ? { ...props.batch } : null);
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
    if (props.batch?.status !== 'processing') return;
    timer = setInterval(async () => {
        const r = await fetch(`/admin/registry/import/${props.batch!.id}/progress`, { headers: { Accept: 'application/json' } });
        if (r.ok) progress.value = { ...progress.value!, ...(await r.json()) };
        if (progress.value?.status !== 'processing') {
            clearInterval(timer);
            router.reload();
        }
    }, 1500);
});
onBeforeUnmount(() => timer && clearInterval(timer));
const pct = computed(() =>
    progress.value?.total_rows
        ? Math.min(100, Math.round((progress.value.processed_rows / Math.max(1, progress.value.total_rows - progress.value.rejected)) * 100))
        : 0,
);
const freezeText = computed(() =>
    props.frozenAt
        ? `Freeze date: ${fmtDate(props.frozenAt, { weekday: 'short', month: 'short', day: 'numeric' })} (7 days before voting)`
        : 'No freeze date set yet',
);
</script>

<template>
    <Head title="Import voter masterlist" />
    <PageHeader
        title="Import voter masterlist"
        :crumbs="[{ label: 'Voter Registry' }, { label: 'Import masterlist' }]"
        :description="`${fmtNumber(voterCount)} voters on the list now.`"
    />

    <template v-if="!batch">
        <form class="card max-w-3xl border-dashed p-6" @submit.prevent="upload.post('/admin/voters/import', { forceFormData: true })">
            <div class="flex items-start gap-4">
                <div class="bg-brand-50 text-brand-700 dark:bg-brand-950 grid size-12 shrink-0 place-items-center rounded-xl">
                    <FileSpreadsheet class="size-6" />
                </div>
                <div class="flex-1 space-y-4">
                    <div>
                        <h2 class="font-semibold">Upload a CSV from the registrar</h2>
                        <p class="text-ink-3 text-sm">
                            Required columns: student ID, name, college, program, year level, enrollment status. Up to 10 MB.
                        </p>
                    </div>
                    <input
                        type="file"
                        accept=".csv,text/csv"
                        class="block text-sm"
                        aria-label="Masterlist CSV"
                        @change="upload.file = ($event.target as HTMLInputElement).files?.[0] ?? null"
                    />
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label class="label" for="src">Source</label
                            ><select id="src" v-model="upload.source" class="input">
                                <option>University Registrar</option>
                                <option>College Registrar</option>
                            </select>
                        </div>
                        <div>
                            <label class="label" for="kind">Kind</label
                            ><select id="kind" v-model="upload.kind" class="input">
                                <option value="initial">New masterlist</option>
                                <option value="refresh">Registrar refresh (compare and create corrections)</option>
                            </select>
                        </div>
                    </div>
                    <Callout v-if="formErr(upload) || upload.errors.file" tone="bad">{{ formErr(upload) || upload.errors.file }}</Callout>
                    <button class="btn-primary" :disabled="!upload.file || upload.processing"><Upload class="size-4" />Upload and check</button>
                </div>
            </div>
        </form>
        <section v-if="history.length" class="mt-6">
            <h2 class="mb-2 font-semibold">Recent imports</h2>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th>File</th>
                            <th>Kind</th>
                            <th>Status</th>
                            <th class="text-right">Imported</th>
                            <th class="text-right">Skipped</th>
                            <th>When</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="h in history" :key="h.id">
                            <td>
                                <Link :href="`/admin/registry/import/${h.id}`" class="link">{{ h.file_name }}</Link>
                            </td>
                            <td>{{ h.kind === 'refresh' ? 'Refresh' : 'Masterlist' }}</td>
                            <td><StatusPill :tone="h.status === 'completed' ? 'ok' : h.status === 'failed' ? 'bad' : 'info'" :label="h.status" /></td>
                            <td class="num text-right">{{ fmtNumber(h.imported) }}</td>
                            <td class="num text-right">{{ fmtNumber(h.rejected) }}</td>
                            <td>{{ fmtDateTime(h.created_at) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </template>

    <template v-else>
        <div class="card flex flex-wrap items-center gap-4 border-dashed p-5">
            <div class="bg-surface-2 text-ink-3 grid size-12 place-items-center rounded-xl"><FileSpreadsheet class="size-6" /></div>
            <div class="min-w-0 flex-1">
                <p class="truncate font-semibold">{{ batch.file_name }}</p>
                <p class="num text-ink-3 text-sm">
                    {{ fmtNumber(analysis?.total ?? batch.total_rows) }} rows · from the {{ batch.source
                    }}<span v-if="batch.kind === 'refresh'"> · registrar refresh</span>
                </p>
            </div>
            <Link href="/admin/registry/import" class="btn-secondary">Replace file</Link>
        </div>

        <div v-if="batch.status !== 'uploaded'" class="card card-pad mt-5 max-w-3xl">
            <template v-if="batch.status === 'processing'">
                <p class="font-semibold">Importing in chunks…</p>
                <div
                    class="bg-mute-bg mt-3 h-3 overflow-hidden rounded-full"
                    role="progressbar"
                    :aria-valuenow="pct"
                    aria-valuemin="0"
                    aria-valuemax="100"
                >
                    <div class="bg-brand-700 h-full transition-all" :style="{ width: pct + '%' }" />
                </div>
                <p class="num text-ink-3 mt-2 text-sm" aria-live="polite">
                    {{ fmtNumber(progress?.processed_rows) }} processed. A queue worker must be running (composer run dev starts one).
                </p>
            </template>
            <template v-else>
                <Callout
                    :tone="batch.status === 'completed' ? 'ok' : 'bad'"
                    :title="batch.status === 'completed' ? (batch.kind === 'refresh' ? 'Comparison done' : 'Import complete') : 'Import failed'"
                >
                    <template v-if="batch.kind === 'refresh'"
                        >Every difference is now a correction for review.
                        <Link href="/admin/registry/corrections" class="underline">Open voter list corrections</Link></template
                    >
                    <span v-else class="num">{{ fmtNumber(batch.imported) }} voters imported, {{ fmtNumber(batch.rejected) }} rows skipped.</span>
                </Callout>
                <a v-if="batch.error_report_path" :href="`/admin/registry/import/${batch.id}/errors`" class="btn-secondary mt-4"
                    >Download error report (CSV)</a
                >
            </template>
        </div>

        <template v-else-if="analysis">
            <div class="mt-4 flex flex-wrap gap-2" aria-live="polite">
                <StatusPill v-if="!analysis.missing.length" tone="ok" :dot="false" size="md"
                    ><Check class="size-4" />{{ fmtNumber(analysis.ready) }} ready</StatusPill
                >
                <StatusPill v-for="(n, k) in analysis.counts" :key="k" tone="warn" size="md">{{ fmtNumber(n) }} {{ issueLabel[k] ?? k }}</StatusPill>
            </div>
            <Callout v-if="analysis.missing.length" tone="bad" class="mt-4" title="Required columns are missing"
                >Map these fields before importing: {{ analysis.missing.map((m) => fieldLabel[m]).join(', ') }}.</Callout
            >

            <section class="card mt-4 overflow-hidden">
                <div class="border-line flex items-center justify-between border-b px-5 py-3">
                    <h2 class="font-semibold">Column mapping</h2>
                    <button class="btn-secondary btn-sm" @click="saveMapping">Apply mapping</button>
                </div>
                <table class="table">
                    <thead>
                        <tr>
                            <th>File column</th>
                            <th class="w-10" />
                            <th>Field</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="f in fields" :key="f">
                            <td>
                                <select v-model="mapping[f]" class="input mono h-9 max-w-xs text-sm" :aria-label="`File column for ${fieldLabel[f]}`">
                                    <option :value="null">— not mapped —</option>
                                    <option v-for="h in analysis.headers" :key="h" :value="h">{{ h }}</option>
                                </select>
                            </td>
                            <td><ArrowRight class="text-ink-3 size-4" /></td>
                            <td class="text-ink">{{ fieldLabel[f] }}<span v-if="required.includes(f)" class="text-bad-fg"> *</span></td>
                        </tr>
                    </tbody>
                </table>
            </section>

            <section class="card mt-4 flex flex-wrap items-center gap-4 p-5">
                <p class="text-ink-2">{{ freezeText }}</p>
                <div class="ml-auto flex flex-wrap items-center gap-3">
                    <p v-if="analysis.unresolved" class="text-ink-3 text-sm">Fix or skip every issue to batch.</p>
                    <button v-if="analysis.issues.length" class="btn-secondary" @click="drawer = true">
                        {{ analysis.unresolved ? `Fix ${analysis.unresolved} issues` : 'Review fixes' }}
                    </button>
                    <label class="flex items-center gap-2 text-sm"
                        ><input v-model="dpoOk" type="checkbox" class="accent-brand-700 size-5" />{{ dpo }} approved releasing this list</label
                    >
                    <button class="btn-primary" :disabled="analysis.unresolved > 0 || !!analysis.missing.length || !dpoOk" @click="start">
                        {{ batch.kind === 'refresh' ? 'Compare with current list' : `Import ${fmtNumber(analysis.ready)} voters` }}
                    </button>
                </div>
            </section>
        </template>
    </template>

    <Modal
        :open="drawer"
        variant="sheet"
        title="Fix issues"
        :description="`${analysis?.unresolved ?? 0} unresolved. Edit the value, or skip the row (it goes in the error report).`"
        @close="drawer = false"
    >
        <ul class="space-y-3">
            <li
                v-for="i in analysis?.issues ?? []"
                :key="i.row"
                class="rounded-xl border p-3"
                :class="i.resolved ? 'border-line' : 'border-warn-dot/50 bg-warn-bg/40'"
            >
                <div class="flex items-center justify-between gap-2">
                    <p class="mono text-sm">Row {{ i.row }} · {{ i.values.student_id || '—' }}</p>
                    <StatusPill
                        :tone="i.resolution === 'skip' ? 'mute' : i.resolved ? 'ok' : 'warn'"
                        :label="i.resolution === 'skip' ? 'Skipped' : i.resolved ? 'Fixed' : 'Needs fix'"
                    />
                </div>
                <p class="text-ink-2 mt-1 text-sm">
                    {{ i.values.full_name }} · {{ i.values.college || 'no college' }} · Yr {{ i.values.year_level }}
                </p>
                <p class="text-warn-fg text-[13px]">{{ i.labels.join(', ') }}</p>
                <div v-if="editing[i.row]" class="mt-2 grid grid-cols-2 gap-2">
                    <input v-model="editing[i.row].student_id" class="input mono h-9 text-sm" aria-label="Student ID" />
                    <input v-model="editing[i.row].college" class="input h-9 text-sm uppercase" aria-label="College" />
                    <input v-model="editing[i.row].year_level" class="input h-9 text-sm" aria-label="Year level" />
                    <input v-model="editing[i.row].program" class="input h-9 text-sm" aria-label="Program" />
                    <button class="btn-primary btn-sm col-span-2" @click="saveFix(i.row)">Save fix</button>
                </div>
                <div v-else class="mt-2 flex gap-2">
                    <button
                        class="btn-secondary btn-sm"
                        @click="
                            editing[i.row] = {
                                student_id: i.values.student_id,
                                college: i.values.college,
                                year_level: i.values.year_level,
                                program: i.values.program,
                            }
                        "
                    >
                        Edit
                    </button>
                    <button v-if="i.resolution !== 'skip'" class="btn-ghost btn-sm" @click="resolve(i.row, 'skip')">Skip row</button>
                    <button v-if="i.resolution" class="btn-ghost btn-sm" @click="resolve(i.row, 'reset')">Undo</button>
                </div>
            </li>
        </ul>
        <template #footer><button class="btn-primary" @click="drawer = false">Done</button></template>
    </Modal>
</template>
