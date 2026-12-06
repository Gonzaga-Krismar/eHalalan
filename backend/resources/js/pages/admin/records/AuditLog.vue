<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtTime } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { ArrowDownUp, Download, Lock } from 'lucide-vue-next';
import { computed, reactive } from 'vue';

defineOptions({ layout: AdminLayout });
type Log = { id: string; created_at: string; actor_type: string; actor_label: string; module: string; action: string; outcome: string };
const props = defineProps<{ logs: Paginated<Log>; filters: Record<string, string> }>();
const f = reactive({
    module: props.filters.module ?? '',
    outcome: props.filters.outcome ?? '',
    from: props.filters.from ?? '',
    to: props.filters.to ?? '',
    q: props.filters.q ?? '',
    sort: props.filters.sort ?? 'desc',
});
const clean = () => Object.fromEntries(Object.entries(f).filter(([k, v]) => v && !(k === 'sort' && v === 'desc')));
const apply = () => router.get('/admin/audit-logs', clean(), { preserveState: true, preserveScroll: true });
const setModule = (m: string) => {
    f.module = m;
    apply();
};
const toggleSort = () => {
    f.sort = f.sort === 'desc' ? 'asc' : 'desc';
    apply();
};
const modules = [
    ['', 'All modules'],
    ['voting', 'Voting'],
    ['registry', 'Registry'],
    ['tally', 'Tally'],
    ['candidacy', 'Candidacy'],
    ['info', 'Info'],
    ['records', 'Records'],
    ['auth', 'Auth'],
    ['system', 'System'],
];
const exportUrl = (format: string) =>
    computed(() => `/admin/audit-logs/export?${new URLSearchParams({ ...clean(), format } as Record<string, string>).toString()}`);
const csvUrl = exportUrl('csv');
const pdfUrl = exportUrl('pdf');
const outcomeTone = { success: 'ok', rejected: 'warn', failed: 'bad' } as const;
</script>

<template>
    <Head title="Audit log" />
    <PageHeader title="Audit log" :crumbs="[{ label: 'Records' }, { label: 'Audit log' }]">
        <template #chip
            ><StatusPill tone="mute" :dot="false"><Lock class="size-3.5" />Read-only</StatusPill></template
        >
        <template #actions>
            <a :href="csvUrl" class="btn-secondary"><Download class="size-4" />CSV</a>
            <a :href="pdfUrl" class="btn-secondary"><Download class="size-4" />PDF</a>
        </template>
    </PageHeader>
    <div class="mb-3 flex flex-wrap gap-2">
        <button v-for="[v, l] in modules" :key="v" class="chip" :class="f.module === v && 'chip-active'" @click="setModule(v)">{{ l }}</button>
    </div>
    <form class="mb-4 flex flex-wrap items-end gap-2" @submit.prevent="apply">
        <div>
            <label class="label" for="aq">Who or what</label
            ><input id="aq" v-model="f.q" class="input h-10 w-56" placeholder="e.g. Chief Commissioner" />
        </div>
        <div>
            <label class="label" for="ao">Outcome</label
            ><select id="ao" v-model="f.outcome" class="input h-10 w-36">
                <option value="">Any</option>
                <option value="success">Success</option>
                <option value="rejected">Rejected</option>
                <option value="failed">Failed</option>
            </select>
        </div>
        <div><label class="label" for="af">From</label><input id="af" v-model="f.from" type="date" class="input h-10" /></div>
        <div><label class="label" for="at">To</label><input id="at" v-model="f.to" type="date" class="input h-10" /></div>
        <button class="btn-secondary h-10">Filter</button>
    </form>
    <div class="table-wrap max-h-[70vh] overflow-y-auto">
        <table class="table">
            <thead>
                <tr>
                    <th>
                        <button class="inline-flex items-center gap-1 uppercase" @click="toggleSort">
                            Time <ArrowDownUp class="size-3.5" /><span class="sr-only">{{
                                f.sort === 'desc' ? 'newest first' : 'oldest first'
                            }}</span>
                        </button>
                    </th>
                    <th>Who</th>
                    <th>Module</th>
                    <th>Action</th>
                    <th>Outcome</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="l in logs.data" :key="l.id">
                    <td class="num whitespace-nowrap">{{ fmtDate(l.created_at) }}, {{ fmtTime(l.created_at) }}</td>
                    <td>{{ l.actor_label }}</td>
                    <td class="capitalize">{{ l.module }}</td>
                    <td class="text-ink">{{ l.action }}</td>
                    <td><StatusPill :tone="outcomeTone[l.outcome as keyof typeof outcomeTone] ?? 'mute'" :label="l.outcome" /></td>
                </tr>
            </tbody>
        </table>
        <EmptyState v-if="!logs.data.length" title="No entries match" />
    </div>
    <Pagination :meta="logs" />
    <p class="text-ink-3 mt-3 text-sm">Entries can't be edited or deleted.</p>
</template>
