<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';

defineOptions({ layout: PublicLayout });
const props = defineProps<{ rules: Record<string, number | number[]> }>();
const sections = [
    { ref: 'Art. II §1', title: 'Election period', text: 'The election period falls within April to May of the school year.' },
    { ref: 'Art. II §5', title: 'Filing of candidacy', text: 'Filing of certificates of candidacy closes before the campaign period begins.' },
    {
        ref: 'Art. II §6',
        title: 'Voter list',
        text: `The official voter list is frozen ${props.rules.freeze_days_before_voting} days before voting. After that, changes need the Chief Commissioner's approval.`,
    },
    {
        ref: 'Art. II §10',
        title: 'Miting de avance',
        text: `The Miting de avance is held at least ${props.rules.miting_min_days_before} days before voting.`,
    },
    { ref: 'Art. III §2K', title: 'Proclamation', text: `Winners are proclaimed within ${props.rules.proclamation_max_days} days after voting.` },
    {
        ref: 'Art. III §2L',
        title: 'Complaints and recount motions',
        text: `Complaints and recount motions are filed within ${props.rules.complaint_hours} hours after results are announced.`,
    },
    { ref: 'Art. IV §2C', title: 'Campaign period', text: `The campaign period lasts at most ${props.rules.campaign_max_days} days.` },
    {
        ref: 'Art. IV §3',
        title: 'Qualifications',
        text: 'A candidate must meet the GWA rule (2.00, no INC or failing grade), carry a regular load or be within 3 units, not be on probation, have at least one year at CMU and one year of leadership, have no OJT in any semester of the term, and present a Good Moral certificate.',
    },
    { ref: 'Art. IV §6', title: 'Screening', text: 'ELECOM screens every application and publishes the official list of qualified candidates.' },
    {
        ref: 'Art. VI §7',
        title: 'Due process',
        text: 'No sanction is imposed without a written notice, a chance to explain, and a hearing. A third minor offense means disqualification.',
    },
];
</script>

<template>
    <Head title="Election Code" />
    <h1 class="mb-1 text-xl font-semibold md:text-2xl">Election Code, in plain words</h1>
    <p class="text-ink-3 mb-5 max-w-2xl">
        A summary of the rules eHALALAN checks. The official text in <Link href="/documents" class="link">Documents</Link> is the authority.
    </p>
    <dl class="grid gap-3 md:grid-cols-2">
        <div v-for="s in sections" :key="s.ref" class="card card-pad">
            <dt class="flex items-center justify-between gap-2">
                <span class="font-semibold">{{ s.title }}</span
                ><span class="mono border-line text-ink-3 rounded border px-1.5 text-[12px]">{{ s.ref }}</span>
            </dt>
            <dd class="text-ink-2 mt-1.5 text-sm">{{ s.text }}</dd>
        </div>
    </dl>
</template>
