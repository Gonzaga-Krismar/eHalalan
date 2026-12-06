<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtNumber } from '@/lib/format';
import { Head, Link, router } from '@inertiajs/vue3';
import { Download } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type E = {
    id: string;
    name: string;
    status: string;
    status_label: string;
    is_mock: boolean;
    start_at: string;
    certified_at: string | null;
    reports: number;
    voted: number;
    resolutions: number;
};
const props = defineProps<{ elections: E[]; handover: { id: string; item: string; done_at: string | null; by: string | null }[] }>();
const done = computed(() => props.handover.filter((h) => h.done_at).length);
const archiving = ref<E | null>(null);
const kept = (e: E) =>
    [
        e.certified_at ? 'Results' : null,
        e.reports ? `${e.reports} canvass report${e.reports > 1 ? 's' : ''}` : null,
        e.resolutions ? `${e.resolutions} resolutions` : null,
        'Audit log',
    ]
        .filter(Boolean)
        .join(', ');
</script>

<template>
    <Head title="Archive and handover" />
    <PageHeader title="Archive and handover" :crumbs="[{ label: 'Records' }, { label: 'Archive and handover' }]" />
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Election</th>
                    <th>What's kept</th>
                    <th class="text-right">Voted</th>
                    <th>Status</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="e in elections" :key="e.id">
                    <td class="text-ink font-medium">
                        {{ e.name }}
                        <p class="text-ink-3 text-[12px] font-normal">
                            {{ fmtDate(e.start_at, { month: 'short', day: 'numeric', year: 'numeric' }) }}
                        </p>
                    </td>
                    <td>{{ kept(e) }}</td>
                    <td class="num text-right">{{ fmtNumber(e.voted) }}</td>
                    <td class="space-x-1">
                        <StatusPill
                            :tone="e.status === 'archived' ? 'mute' : 'info'"
                            :label="e.status === 'archived' ? 'Archived' : e.status_label"
                        /><StatusPill v-if="e.is_mock" tone="warn" label="Test" />
                    </td>
                    <td class="text-right whitespace-nowrap">
                        <Link v-if="e.certified_at" :href="`/results?election=${e.id}`" class="btn-ghost btn-sm">Results</Link>
                        <a :href="`/admin/records/archive/${e.id}/export`" class="btn-ghost btn-sm"><Download class="size-4" />Package</a>
                        <button v-if="e.status === 'certified'" class="btn-secondary btn-sm" @click="archiving = e">Archive</button>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
    <section class="card card-pad mt-5 max-w-3xl">
        <div class="flex items-center justify-between">
            <h2 class="font-semibold">Handover to the next ELECOM</h2>
            <span class="num text-ink-3 text-sm">{{ done }} of {{ handover.length }}</span>
        </div>
        <div class="bg-mute-bg mt-3 h-2 overflow-hidden rounded-full">
            <div class="bg-brand-700 h-full" :style="{ width: (done / Math.max(1, handover.length)) * 100 + '%' }" />
        </div>
        <ul class="mt-3">
            <li v-for="h in handover" :key="h.id">
                <label class="flex min-h-11 items-center gap-3"
                    ><input
                        type="checkbox"
                        class="accent-brand-700 size-5"
                        :checked="!!h.done_at"
                        @change="router.post(`/admin/records/handover/${h.id}`, {}, { preserveScroll: true })"
                    /><span :class="h.done_at ? 'text-ink' : 'text-ink-2'">{{ h.item }}</span
                    ><span v-if="h.done_at" class="text-ink-3 ml-auto text-[12px]">{{ fmtDate(h.done_at) }} · {{ h.by }}</span></label
                >
            </li>
        </ul>
        <p class="hint">"Voter list deleted" is ticked automatically when php artisan ehalalan:purge-personal-data runs.</p>
    </section>
    <ReasonDialog
        :open="!!archiving"
        :title="`Archive ${archiving?.name}?`"
        description="The election becomes read-only history. Results and reports stay browsable."
        :require-reason="false"
        confirm-label="Archive"
        @close="archiving = null"
        @confirm="router.post(`/admin/records/archive/${archiving!.id}`, {}, { onSuccess: () => (archiving = null) })"
    />
</template>
