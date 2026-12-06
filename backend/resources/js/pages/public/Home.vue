<script setup lang="ts">
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { useNow } from '@/composables/useNow';
import { useShared } from '@/composables/useShared';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { Head, Link } from '@inertiajs/vue3';
import { BarChart3, BookOpen, ChevronRight, KeyRound, Mail, ScrollText, ShieldCheck, Smartphone, Users } from 'lucide-vue-next';
import { computed } from 'vue';

defineOptions({ layout: PublicLayout });
const props = defineProps<{
    deadlines: { key: string; label: string; starts_at: string; ends_at: string | null }[];
    announcements: { id: string; title: string; slug: string; type: string; published_at: string | null; publish_at: string | null }[];
    stats: { positions: number; candidates: number } | null;
}>();
const { props: shared } = useShared();
const e = computed(() => shared.value.election);
const now = useNow(1000);
const upcoming = computed(() => props.deadlines.filter((d) => new Date(d.ends_at ?? d.starts_at).getTime() >= now.value - 86400000).slice(0, 4));
const countdown = computed(() => {
    if (!e.value) return null;
    const ms = new Date(e.value.start_at).getTime() - now.value;
    if (ms <= 0) return null;
    const d = Math.floor(ms / 86400000),
        h = Math.floor((ms % 86400000) / 3600000),
        m = Math.floor((ms % 3600000) / 60000);
    return [
        { n: d, l: 'days' },
        { n: h, l: 'hours' },
        { n: m, l: 'minutes' },
    ];
});
const phaseTone = computed(() =>
    e.value?.status === 'open' ? 'ok' : e.value?.status === 'paused' ? 'warn' : e.value?.status === 'certified' ? 'ok' : 'ok',
);
const headline = computed(() => {
    const x = e.value;
    if (!x) return 'No election is scheduled yet.';
    if (x.recovery_mode) return 'Voting is closed for now while election records are reconciled.';
    if (x.status === 'open') return `Voting is open until ${fmtDateTime(x.end_at).split(' · ')[1]}`;
    if (x.status === 'paused') return 'Voting is suspended for now';
    if (x.status === 'closed') return 'Voting has closed. Results follow after the canvass.';
    if (x.status === 'certified' || x.status === 'archived') return 'Official results are out';
    return `Voting opens ${fmtDateTime(x.start_at)}`;
});
const steps = [
    {
        icon: KeyRound,
        title: 'Activate your account',
        text: 'Enter your student ID and email, then show your CMU ID to your college representative.',
    },
    { icon: Mail, title: 'Get a one-time code', text: 'On voting day, sign in with your student ID. We email you a 6-digit code.' },
    { icon: Smartphone, title: 'Vote on your phone or on-site', text: 'Choose one position at a time. You can leave any position blank.' },
    { icon: ShieldCheck, title: 'Keep your receipt', text: 'Your receipt proves your vote was recorded. It never shows your choices.' },
];
const faqs = [
    {
        q: 'Can anyone see how I voted?',
        a: 'No. Your ballot is stored without your name or student ID. ELECOM, administrators and developers cannot link a ballot to a student.',
    },
    {
        q: 'What if I lose connection while voting?',
        a: 'Nothing is saved until you see "Vote recorded". If you are unsure, sign in again: the system will tell you if your vote was already recorded. It never counts two ballots.',
    },
    {
        q: 'I am not on the voter list. What do I do?',
        a: 'Sign in to request a correction, or visit your college electoral representative with your Certificate of Registration.',
    },
    {
        q: 'Can I vote without a phone?',
        a: 'Yes. Go to your college polling place. The officer checks your CMU ID and gives you a one-time code for the kiosk.',
    },
];
</script>

<template>
    <Head title="Election home" />
    <section class="grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
        <div class="card card-pad relative overflow-hidden sm:p-8">
            <div class="from-brand-700 via-brand-500 to-gold-400 absolute inset-x-0 top-0 h-1 bg-gradient-to-r" aria-hidden="true" />
            <div class="flex flex-wrap items-center justify-between gap-3">
                <p class="eyebrow">{{ e?.name ?? 'eHALALAN' }}<span v-if="e?.is_mock"> · mock</span></p>
                <StatusPill v-if="e?.phase" :tone="phaseTone">{{ e.status === 'open' ? 'Voting open' : e.phase.label }}</StatusPill>
            </div>
            <h1 class="text-ink mt-4 text-2xl font-semibold sm:text-4xl">{{ headline }}</h1>
            <p class="text-ink-3 mt-3 max-w-xl">
                The official election system of the CMU Supreme Student Council ELECOM. One student, one ballot, and nobody can see how you voted.
            </p>
            <div v-if="countdown && e?.status === 'draft'" class="mt-6 flex gap-3" aria-live="off">
                <div v-for="c in countdown" :key="c.l" class="bg-brand-50 dark:bg-brand-950 min-w-20 rounded-xl px-4 py-3 text-center">
                    <p class="num text-brand-800 dark:text-brand-200 text-2xl font-semibold">{{ c.n }}</p>
                    <p class="text-ink-3 text-[12px]">{{ c.l }}</p>
                </div>
            </div>
            <div class="mt-6 flex flex-wrap gap-2">
                <Link v-if="e?.recovery_mode" href="/live-tally" class="btn-primary">See voting status</Link>
                <Link v-else-if="e?.status === 'open'" href="/vote" class="btn-primary">Vote now</Link>
                <Link v-else-if="e?.certified_at" href="/results" class="btn-primary">See official results</Link>
                <Link v-else href="/activate" class="btn-primary">Activate your voter account</Link>
                <Link href="/candidates" class="btn-secondary">Meet the candidates</Link>
            </div>
        </div>

        <div class="card card-pad">
            <h2 class="text-base font-semibold">Next deadlines</h2>
            <ol v-if="upcoming.length" class="mt-4">
                <li v-for="(d, i) in upcoming" :key="d.key" class="grid grid-cols-[64px_20px_1fr] items-start">
                    <span class="num text-ink-3 pt-0.5 text-sm">{{ fmtDate(d.starts_at) }}</span>
                    <span class="flex h-full flex-col items-center" aria-hidden="true">
                        <span class="mt-1.5 size-3 rounded-full border-2" :class="d.key === 'voting' ? 'border-brand-700' : 'border-line-strong'" />
                        <span v-if="i < upcoming.length - 1" class="bg-line-strong w-px flex-1" />
                    </span>
                    <span class="pb-5 text-[15px]" :class="d.key === 'voting' ? 'text-ink font-semibold' : 'text-ink-2'">{{
                        d.key === 'voting' ? 'Voting day' : d.label
                    }}</span>
                </li>
            </ol>
            <p v-else class="text-ink-3 mt-3 text-sm">No upcoming deadlines.</p>
            <Link href="/calendar" class="link mt-1 inline-flex items-center gap-1 text-sm">Full calendar <ChevronRight class="size-4" /></Link>
        </div>
    </section>

    <section class="mt-5 grid gap-5 lg:mt-8 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
        <div class="card overflow-hidden">
            <div class="flex items-center justify-between px-5 pt-4 pb-3">
                <h2 class="text-base font-semibold">Announcements</h2>
                <Link href="/announcements" class="link text-sm">All</Link>
            </div>
            <ul class="border-line border-t">
                <li v-for="a in announcements" :key="a.id" class="border-line border-b last:border-0">
                    <Link :href="`/announcements/${a.slug}`" class="hover:bg-surface-2 flex min-h-16 items-center justify-between gap-3 px-5 py-3">
                        <span
                            ><span class="text-ink block font-medium">{{ a.title }}</span
                            ><span class="text-ink-3 text-sm">{{ fmtDate(a.published_at ?? a.publish_at) }}</span></span
                        >
                        <ChevronRight class="text-ink-3 size-5 shrink-0" aria-hidden="true" />
                    </Link>
                </li>
                <li v-if="!announcements.length" class="text-ink-3 px-5 py-6 text-sm">No announcements yet.</li>
            </ul>
        </div>
        <div class="grid grid-cols-3 gap-3 self-start">
            <Link
                href="/candidates"
                class="card hover:border-brand-600 flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center text-sm font-medium"
                ><Users class="text-brand-700 dark:text-brand-300 size-6" />Candidates</Link
            >
            <Link
                href="/election-code"
                class="card hover:border-brand-600 flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center text-sm font-medium"
                ><ScrollText class="text-brand-700 dark:text-brand-300 size-6" />Election Code</Link
            >
            <Link
                href="/results"
                class="card hover:border-brand-600 flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center text-sm font-medium"
                ><BarChart3 class="text-brand-700 dark:text-brand-300 size-6" />Results</Link
            >
            <div v-if="stats" class="card divide-line col-span-3 grid grid-cols-2 divide-x">
                <div class="p-4 text-center">
                    <p class="num text-2xl font-semibold">{{ stats.positions }}</p>
                    <p class="text-ink-3 text-[13px]">positions on the ballot</p>
                </div>
                <div class="p-4 text-center">
                    <p class="num text-2xl font-semibold">{{ stats.candidates }}</p>
                    <p class="text-ink-3 text-[13px]">qualified candidates</p>
                </div>
            </div>
        </div>
    </section>

    <section class="mt-8 lg:mt-12" aria-labelledby="how">
        <h2 id="how" class="text-lg font-semibold">How to vote</h2>
        <ol class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <li v-for="(s, i) in steps" :key="s.title" class="card card-pad">
                <div class="flex items-center gap-3">
                    <span class="bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 grid size-9 place-items-center rounded-lg"
                        ><component :is="s.icon" class="size-5" /></span
                    ><span class="text-ink-3 text-sm font-semibold">Step {{ i + 1 }}</span>
                </div>
                <p class="mt-3 font-semibold">{{ s.title }}</p>
                <p class="text-ink-3 mt-1 text-sm">{{ s.text }}</p>
            </li>
        </ol>
    </section>

    <section class="mt-8 grid gap-5 lg:mt-12 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
        <div>
            <h2 class="text-lg font-semibold">Questions</h2>
            <div class="card divide-line mt-4 divide-y">
                <details v-for="f in faqs" :key="f.q" class="group px-5 py-4">
                    <summary class="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                        {{ f.q }}<ChevronRight class="text-ink-3 size-4 shrink-0 transition group-open:rotate-90" />
                    </summary>
                    <p class="text-ink-3 mt-2 text-sm">{{ f.a }}</p>
                </details>
            </div>
        </div>
        <div class="card card-pad self-start">
            <div class="flex items-center gap-2">
                <BookOpen class="text-brand-700 dark:text-brand-300 size-5" />
                <h2 class="font-semibold">Your privacy</h2>
            </div>
            <p class="text-ink-3 mt-2 text-sm">
                We use only what we need to confirm you can vote: your student ID, name, college, program, year level, enrollment status and email.
                Your CMU ID is checked in person and never photographed. Personal data is removed after the protest period (RA 10173).
            </p>
            <Link href="/privacy" class="link mt-3 inline-block text-sm">Read the privacy notice</Link>
        </div>
    </section>
</template>
