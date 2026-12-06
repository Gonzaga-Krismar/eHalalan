<script setup lang="ts">
import KpiCard from '@/components/ehalalan/KpiCard.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtNumber } from '@/lib/format';
import { Head, Link } from '@inertiajs/vue3';
import { computed } from 'vue';

defineOptions({ layout: AdminLayout });
const props = defineProps<{
    kpis: null | {
        applications: number;
        to_screen: number;
        activated: number;
        awaiting_approval: number;
        eligible: number;
        voted: number;
        turnout_pct: number;
        open_cases: number;
        pending_corrections: number;
    };
    phases: { key: string; label: string; starts_at: string; ends_at: string | null }[];
}>();
const { props: shared, staff, can } = useShared();
const e = computed(() => shared.value.adminElection);
const now = Date.now();
const phaseState = (p: { starts_at: string; ends_at: string | null }) => {
    const s = new Date(p.starts_at).getTime(),
        en = new Date(p.ends_at ?? p.starts_at).getTime() + (p.ends_at ? 0 : 86400000);
    return now < s ? 'next' : now > en ? 'done' : 'now';
};
const actions = computed(() =>
    [
        {
            label: 'Screen applications',
            href: '/admin/candidacy/screening',
            perm: 'candidacy.screen',
            note: props.kpis?.to_screen ? `${props.kpis.to_screen} waiting` : '',
        },
        {
            label: 'Approve activations',
            href: '/admin/registry/activations',
            perm: 'registry.activate',
            note: props.kpis?.awaiting_approval ? `${props.kpis.awaiting_approval} waiting` : '',
        },
        {
            label: 'Review list corrections',
            href: '/admin/registry/corrections',
            perm: 'registry.corrections',
            note: props.kpis?.pending_corrections ? `${props.kpis.pending_corrections} pending` : '',
        },
        { label: 'Issue on-site codes', href: '/admin/polling', perm: 'polling.checkin', note: '' },
        { label: 'Voting control', href: '/admin/voting/control', perm: 'voting.control', note: '' },
        { label: 'Turnout monitor', href: '/admin/tally/turnout', perm: 'tally.view', note: '' },
        { label: 'Canvass report', href: '/admin/tally/canvass', perm: 'tally.canvass', note: '' },
        { label: 'Post an announcement', href: '/admin/announcements/create', perm: 'info.manage', note: '' },
        { label: 'Import masterlist', href: '/admin/registry/import', perm: 'registry.import', note: '' },
        { label: 'Party portal', href: '/admin/party', perm: 'party.manage', note: '' },
        { label: 'Manage staff accounts', href: '/admin/users', perm: 'admin.users', note: '' },
    ].filter((a) => can(a.perm)),
);
</script>

<template>
    <Head title="Overview" />
    <PageHeader :title="`Good day, ${staff?.full_name.split(' ')[0]}`" :description="staff?.title">
        <template v-if="e" #chip
            ><StatusPill tone="info">{{ e.name }}</StatusPill></template
        >
    </PageHeader>
    <div v-if="kpis" class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="Candidacy applications" :value="fmtNumber(kpis.applications)" :sub="`${kpis.to_screen} to screen`" />
        <KpiCard label="Activated voters" :value="fmtNumber(kpis.activated)" :sub="`${kpis.awaiting_approval} awaiting approval`" />
        <KpiCard label="Turnout" :value="`${kpis.turnout_pct}%`" :sub="`${fmtNumber(kpis.voted)} of ${fmtNumber(kpis.eligible)}`" tone="brand" />
        <KpiCard label="Open complaints and cases" :value="fmtNumber(kpis.open_cases)" />
    </div>
    <div class="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section class="card card-pad">
            <h2 class="font-semibold">Election timeline</h2>
            <ol class="mt-4 space-y-0">
                <li v-for="(p, i) in phases" :key="p.key" class="grid grid-cols-[18px_1fr_auto] gap-3">
                    <span class="flex flex-col items-center" aria-hidden="true">
                        <span
                            class="mt-1.5 size-3 rounded-full border-2"
                            :class="
                                { done: 'border-brand-700 bg-brand-700', now: 'border-gold-500 bg-gold-300', next: 'border-line-strong' }[
                                    phaseState(p)
                                ]
                            "
                        />
                        <span v-if="i < phases.length - 1" class="bg-line-strong w-px flex-1" />
                    </span>
                    <span class="pb-4 text-[15px]" :class="phaseState(p) === 'now' ? 'text-ink font-semibold' : 'text-ink-2'"
                        >{{ p.label }} <StatusPill v-if="phaseState(p) === 'now'" tone="warn" class="ml-1">Now</StatusPill></span
                    >
                    <span class="num text-ink-3 text-sm"
                        >{{ fmtDate(p.starts_at)
                        }}<template v-if="p.ends_at && fmtDate(p.ends_at) !== fmtDate(p.starts_at)">–{{ fmtDate(p.ends_at) }}</template></span
                    >
                </li>
            </ol>
            <p v-if="!phases.length" class="text-ink-3 mt-2 text-sm">No calendar yet.</p>
        </section>
        <section class="card card-pad self-start">
            <h2 class="font-semibold">Quick actions</h2>
            <ul class="divide-line mt-3 divide-y">
                <li v-for="a in actions" :key="a.href">
                    <Link :href="a.href" class="hover:text-brand-700 flex min-h-11 items-center justify-between gap-3 py-2 text-[15px]"
                        >{{ a.label
                        }}<span v-if="a.note" class="num bg-warn-bg text-warn-fg rounded-full px-2 text-[12px] font-medium">{{ a.note }}</span></Link
                    >
                </li>
            </ul>
        </section>
    </div>
</template>
