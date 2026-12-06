<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { correctionLabel, correctionTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Change = { from: unknown; to: unknown };
type Row = {
    id: string;
    student_id: string;
    full_name: string;
    change_type: string;
    changes: Record<string, Change>;
    source: string;
    has_evidence: boolean;
    evidence_url: string | null;
    note: string | null;
    status: string;
    requires_chief_approval: boolean;
    reviewer: string | null;
    review_note: string | null;
    created_at: string;
};
const props = defineProps<{ items: Paginated<Row>; status: string | null; frozenAt: string | null; canApproveFrozen: boolean }>();
const selectedId = ref<string | null>(null);
const selected = computed(() => props.items.data.find((r) => r.id === selectedId.value) ?? null);
const decidable = computed(
    () =>
        !!selected.value &&
        ['pending', 'needs_approval'].includes(selected.value.status) &&
        (!(selected.value.requires_chief_approval || props.frozenAt) || props.canApproveFrozen),
);
const label: Record<string, string> = { full_name: 'Name', college: 'College', program: 'Program', year_level: 'Year', enrollment_status: 'Status' };
const changeText = (r: Row) => {
    if (r.change_type === 'add') return `Add (${r.note ?? 'missing from list'})`;
    if (r.change_type === 'remove') return `Remove (${r.note ?? 'dropped'})`;
    return Object.entries(r.changes)
        .map(([k, v]) => (k === 'year_level' ? `Year ${v.from} → ${v.to}` : `${label[k] ?? k}: ${v.from} → ${v.to}`))
        .join('; ');
};
const sourceText = (r: Row) => (r.source === 'registrar_refresh' ? 'Registrar refresh' : r.has_evidence ? 'Request + COR' : 'Student request');
const rejecting = ref(false);
const approve = () => router.post(`/admin/registry/corrections/${selectedId.value}/approve`, {}, { preserveScroll: true });
const reject = (note: string) =>
    router.post(
        `/admin/registry/corrections/${selectedId.value}/reject`,
        { note },
        { preserveScroll: true, onSuccess: () => (rejecting.value = false) },
    );
const filters: [string, string][] = [
    ['', 'All'],
    ['needs_approval', 'Needs approval'],
    ['pending', 'Pending'],
    ['applied', 'Applied'],
    ['rejected', 'Rejected'],
];
</script>

<template>
    <Head title="Voter list corrections" />
    <PageHeader title="Voter list corrections" :crumbs="[{ label: 'Voter Registry' }, { label: 'List corrections' }]" />
    <Callout v-if="frozenAt" tone="lock" class="mb-4"
        ><b>List frozen {{ fmtDate(frozenAt) }}</b> · Changes now need the Chief Commissioner's approval</Callout
    >
    <div class="mb-3 flex flex-wrap gap-2">
        <button
            v-for="[v, l] in filters"
            :key="v"
            class="chip"
            :class="(status ?? '') === v && 'chip-active'"
            @click="router.get('/admin/registry/corrections', v ? { status: v } : {}, { preserveState: true })"
        >
            {{ l }}
        </button>
    </div>
    <div class="table-wrap">
        <div class="border-line flex min-h-16 flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <p class="text-[15px]">
                <template v-if="selected"
                    >Selected: <b>{{ selected.full_name }}</b> <span class="mono text-ink-3">{{ selected.student_id }}</span></template
                >
                <span v-else class="text-ink-3">Select a row to decide.</span>
            </p>
            <div class="flex gap-2">
                <a v-if="selected?.evidence_url" :href="selected.evidence_url" target="_blank" rel="noopener" class="btn-ghost btn-sm">View COR</a>
                <button class="btn-secondary text-bad-fg" :disabled="!decidable" @click="rejecting = true">Reject</button>
                <button class="btn-primary" :disabled="!decidable" @click="approve">Approve</button>
            </div>
        </div>
        <table class="table">
            <thead>
                <tr>
                    <th>Student</th>
                    <th>Change</th>
                    <th>Source</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="r in items.data"
                    :key="r.id"
                    class="row-link"
                    :class="selectedId === r.id && 'row-selected'"
                    tabindex="0"
                    :aria-selected="selectedId === r.id"
                    @click="selectedId = r.id"
                    @keydown.enter="selectedId = r.id"
                >
                    <td>
                        <p class="text-ink font-medium">{{ r.full_name }}</p>
                        <p class="mono text-ink-3 text-[12px]">{{ r.student_id }}</p>
                    </td>
                    <td>
                        {{ changeText(r) }}
                        <p v-if="r.note && r.change_type === 'update'" class="text-ink-3 text-[12px]">“{{ r.note }}”</p>
                    </td>
                    <td>{{ sourceText(r) }}</td>
                    <td>
                        <StatusPill :tone="correctionTone[r.status]" :label="correctionLabel[r.status]" />
                        <p v-if="r.reviewer" class="text-ink-3 mt-1 text-[12px]">{{ r.reviewer }}</p>
                    </td>
                </tr>
            </tbody>
        </table>
        <EmptyState v-if="!items.data.length" title="No corrections" text="Student requests and registrar refresh differences appear here." />
    </div>
    <Pagination :meta="items" />
    <ReasonDialog
        :open="rejecting"
        title="Reject this correction?"
        reason-label="Note to the student (saved in the audit log)"
        confirm-label="Reject"
        danger
        @close="rejecting = false"
        @confirm="reject"
    />
</template>
