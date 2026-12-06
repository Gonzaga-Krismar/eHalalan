<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { candidateTone } from '@/components/ehalalan/status';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtBytes, fmtDate, toLocalInput } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, router, useForm } from '@inertiajs/vue3';
import { ExternalLink, FileText, Search } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

defineOptions({ layout: AdminLayout });
type Row = {
    id: string;
    full_name: string;
    student_id: string;
    party: string;
    position: string;
    docs: string;
    docs_complete: boolean;
    status: string;
    status_label: string;
    correction_deadline: string | null;
    checks_passed: number;
    submitted_at: string | null;
};
type Selected = Row & {
    college: string;
    program: string;
    year_level: number;
    platform: string | null;
    remarks: string | null;
    reviewer: string | null;
    documents: { id: string; label: string; name: string; mime: string; size: number; url: string }[];
    checks: { key: string; label: string; passed: boolean }[];
};
const props = defineProps<{
    items: Paginated<Row>;
    selected: Selected | null;
    filters: { status: string | null; q: string };
    counts: Record<string, number>;
    requiredDocs: number;
}>();
const { can } = useShared();
const total = computed(() => Object.values(props.counts).reduce((a, b) => a + b, 0));
const q = ref(props.filters.q ?? '');
const go = (params: Record<string, string | null | undefined>) =>
    router.get(
        '/admin/candidacy/screening',
        { status: props.filters.status, q: q.value || undefined, ...params },
        { preserveState: true, preserveScroll: true, replace: true },
    );
let t: ReturnType<typeof setTimeout>;
watch(q, () => {
    clearTimeout(t);
    t = setTimeout(() => go({ selected: undefined }), 300);
});
const select = (id: string | null) =>
    router.get(
        '/admin/candidacy/screening',
        { status: props.filters.status, q: q.value || undefined, page: props.items.current_page, selected: id ?? undefined },
        { preserveState: true, preserveScroll: true, only: ['selected', 'items'] },
    );

const checks = computed(() => props.selected?.checks ?? []);
const passed = computed(() => checks.value.filter((c) => c.passed).length);
const reviewable = computed(() => ['pending', 'in_review', 'needs_correction'].includes(props.selected?.status ?? ''));
const toggle = (key: string, v: boolean) =>
    router.post(
        `/admin/candidacy/${props.selected!.id}/checks`,
        { rule: key, passed: v },
        { preserveScroll: true, preserveState: true, only: ['selected', 'items'] },
    );
const qualify = () => router.post(`/admin/candidacy/${props.selected!.id}/qualify`, {}, { preserveScroll: true });
const defOpen = ref(false);
const def = useForm({ remarks: '', deadline: toLocalInput(new Date(Date.now() + 2 * 86400000).toISOString()) });
const denyOpen = ref(false);
const statusChips = [
    ['', 'All'],
    ['pending', 'Submitted'],
    ['in_review', 'In review'],
    ['needs_correction', 'Needs correction'],
    ['qualified', 'Qualified'],
    ['rejected', 'Rejected'],
];
const statusText = (r: Row) =>
    r.status === 'needs_correction' && r.correction_deadline ? `Fix by ${fmtDate(r.correction_deadline)}` : r.status_label;
</script>

<template>
    <Head title="Candidacy screening" />
    <PageHeader title="Candidacy screening" :crumbs="[{ label: 'Candidacy' }, { label: 'Screening queue' }]">
        <template #chip><StatusPill tone="info" :label="`${total} applications`" /></template>
        <template #actions
            ><button v-if="can('candidacy.publish')" class="btn-secondary" @click="router.post('/admin/candidacy/publish-list')">
                Publish official list
            </button></template
        >
    </PageHeader>

    <div class="grid gap-5" :class="selected ? 'xl:grid-cols-[1fr_440px]' : ''">
        <div class="min-w-0">
            <div class="mb-3 flex flex-wrap items-center gap-2">
                <div class="relative w-full sm:w-64">
                    <Search class="text-ink-3 absolute top-3 left-3 size-4" /><input
                        v-model="q"
                        class="input pl-9"
                        placeholder="Search name or student ID"
                        aria-label="Search applicants"
                    />
                </div>
                <button
                    v-for="[v, l] in statusChips"
                    :key="v"
                    class="chip"
                    :class="(filters.status ?? '') === v && 'chip-active'"
                    @click="go({ status: v || undefined })"
                >
                    {{ l }}<span v-if="v && counts[v]" class="num text-ink-3">{{ counts[v] }}</span>
                </button>
            </div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th scope="col">Applicant</th>
                            <th scope="col">Position</th>
                            <th scope="col" class="text-right">Docs</th>
                            <th scope="col">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="r in items.data"
                            :key="r.id"
                            class="row-link"
                            :class="selected?.id === r.id && 'row-selected'"
                            tabindex="0"
                            @click="select(r.id)"
                            @keydown.enter="select(r.id)"
                        >
                            <td>
                                <p class="text-ink font-medium">{{ r.full_name }}</p>
                                <p class="text-ink-3 text-[13px]">{{ r.party }}</p>
                            </td>
                            <td>{{ r.position }}</td>
                            <td class="num text-right" :class="!r.docs_complete && 'text-warn-fg font-medium'">{{ r.docs }}</td>
                            <td><StatusPill :tone="candidateTone[r.status]" :label="statusText(r)" /></td>
                        </tr>
                    </tbody>
                </table>
                <EmptyState v-if="!items.data.length" title="No applications here" text="Try another filter, or wait for filing to open." />
            </div>
            <Pagination :meta="items" />
            <p v-if="!selected && items.data.length" class="text-ink-3 mt-2 text-sm">Select a row to screen it.</p>
        </div>

        <aside v-if="selected" class="card flex flex-col self-start xl:sticky xl:top-20" aria-label="Applicant detail">
            <div class="border-line flex items-start justify-between gap-3 border-b p-5">
                <div>
                    <h2 class="text-lg font-semibold">{{ selected.full_name }}</h2>
                    <p class="text-ink-3 text-sm">{{ selected.position }} · {{ selected.party }}</p>
                    <p class="mono text-ink-3 text-[13px]">
                        {{ selected.student_id }} · {{ selected.college }} · {{ selected.program }} · Yr {{ selected.year_level }}
                    </p>
                </div>
                <div class="flex items-center gap-2">
                    <StatusPill :tone="candidateTone[selected.status]" :label="selected.status_label" /><button
                        class="btn-ghost btn-sm"
                        aria-label="Close"
                        @click="select(null)"
                    >
                        ✕
                    </button>
                </div>
            </div>
            <div class="space-y-5 p-5">
                <Callout v-if="selected.remarks" :tone="selected.status === 'rejected' ? 'bad' : 'warn'" title="Remarks sent">{{
                    selected.remarks
                }}</Callout>
                <section>
                    <h3 class="text-sm font-semibold">
                        Documents <span class="num text-ink-3">{{ selected.documents.length }}/{{ requiredDocs }}</span>
                    </h3>
                    <ul class="mt-2 space-y-1.5">
                        <li v-for="d in selected.documents" :key="d.id">
                            <a
                                :href="d.url"
                                target="_blank"
                                rel="noopener"
                                class="border-line hover:bg-surface-2 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                                ><span class="flex min-w-0 items-center gap-2"
                                    ><FileText class="text-ink-3 size-4 shrink-0" /><span class="truncate">{{ d.label }}</span></span
                                ><span class="text-ink-3 flex shrink-0 items-center gap-1 text-[12px]"
                                    >{{ fmtBytes(d.size) }}<ExternalLink class="size-3.5" /></span
                            ></a>
                        </li>
                    </ul>
                    <p class="hint">Links expire in 10 minutes. Viewing is logged.</p>
                </section>
                <section>
                    <div class="flex items-center justify-between">
                        <h3 class="text-sm font-semibold">Qualifications · Art. IV §3</h3>
                        <span class="num text-ink-3 text-sm">{{ passed }} of 7</span>
                    </div>
                    <ul class="mt-2 space-y-1">
                        <li v-for="c in checks" :key="c.key">
                            <label class="hover:bg-surface-2 flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 text-[15px]"
                                ><input
                                    type="checkbox"
                                    class="accent-brand-700 size-5"
                                    :checked="c.passed"
                                    :disabled="!reviewable"
                                    @change="toggle(c.key, ($event.target as HTMLInputElement).checked)"
                                />{{ c.label }}</label
                            >
                        </li>
                    </ul>
                </section>
                <details v-if="selected.platform" class="text-sm">
                    <summary class="cursor-pointer font-semibold">Plan of action</summary>
                    <p class="text-ink-2 mt-2 whitespace-pre-line">{{ selected.platform }}</p>
                </details>
            </div>
            <div v-if="reviewable" class="border-line bg-surface-2 mt-auto space-y-2 border-t p-5">
                <p class="text-ink-3 text-[13px]">Tick all seven rules to mark this applicant qualified.</p>
                <button class="btn-primary w-full" :disabled="passed < 7" @click="qualify">Mark qualified</button>
                <div class="grid grid-cols-[1fr_auto] gap-2">
                    <button class="btn-secondary" @click="defOpen = true">Send deficiency notice</button>
                    <button class="btn-secondary text-bad-fg" @click="denyOpen = true">Deny</button>
                </div>
            </div>
        </aside>
    </div>

    <Modal
        :open="defOpen"
        title="Send deficiency notice"
        description="The applicant is emailed the remarks and the deadline. Status becomes Needs correction."
        @close="defOpen = false"
    >
        <form
            id="def"
            class="space-y-4"
            @submit.prevent="
                def.post(`/admin/candidacy/${selected!.id}/deficiency`, {
                    preserveScroll: true,
                    onSuccess: () => {
                        defOpen = false;
                        def.reset('remarks');
                    },
                })
            "
        >
            <div>
                <label class="label" for="rm">What to correct</label
                ><textarea
                    id="rm"
                    v-model="def.remarks"
                    class="input"
                    rows="4"
                    required
                    placeholder="e.g. Upload a certified true copy of grades for 2nd semester."
                />
                <p v-if="def.errors.remarks" class="error-text">{{ def.errors.remarks }}</p>
            </div>
            <div>
                <label class="label" for="dl">Deadline</label><input id="dl" v-model="def.deadline" type="datetime-local" class="input" required />
                <p v-if="def.errors.deadline" class="error-text">{{ def.errors.deadline }}</p>
            </div>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="defOpen = false">Cancel</button
            ><button form="def" class="btn-primary" :disabled="def.processing">Send notice</button></template
        >
    </Modal>
    <ReasonDialog
        :open="denyOpen"
        title="Deny this application?"
        description="The applicant is emailed your remarks. This decision is audited."
        reason-label="Remarks to the applicant"
        confirm-label="Deny application"
        danger
        @close="denyOpen = false"
        @confirm="
            (r) => router.post(`/admin/candidacy/${selected!.id}/deny`, { remarks: r }, { preserveScroll: true, onSuccess: () => (denyOpen = false) })
        "
    />
</template>
