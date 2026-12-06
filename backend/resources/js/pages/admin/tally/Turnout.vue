<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import KpiCard from '@/components/ehalalan/KpiCard.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtNumber, fmtTime, pct } from '@/lib/format';
import { Head } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type T = {
    eligible: number;
    voted: number;
    pct: number;
    online: number;
    onsite: number;
    by_college: { code: string; name: string; eligible: number; voted: number; pct: number }[];
    updated_at: string;
    scoped_college: string | null;
};
const props = defineProps<{ turnout: T }>();
const t = ref<T>(props.turnout);
const showAll = ref(false);
const rows = computed(() => (showAll.value ? t.value.by_college : t.value.by_college.slice(0, 6)));
let timer: ReturnType<typeof setInterval>;
onMounted(() => {
    timer = setInterval(async () => {
        const r = await fetch('/admin/tally/turnout.json', { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (r.ok) t.value = await r.json();
    }, 30000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
    <Head title="Turnout monitor" />
    <PageHeader
        title="Turnout monitor"
        :description="t.scoped_college ? `Your college: ${t.scoped_college}` : undefined"
        :crumbs="[{ label: 'Tally' }, { label: 'Turnout monitor' }]"
    >
        <template #chip
            ><StatusPill tone="mute" aria-live="polite">Updated {{ fmtTime(t.updated_at) }} · every 30 s</StatusPill></template
        >
    </PageHeader>
    <div class="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Voted" :value="fmtNumber(t.voted)" :sub="`of ${fmtNumber(t.eligible)} · ${t.pct}%`" tone="brand" />
        <KpiCard label="Online" :value="fmtNumber(t.online)" :sub="`${pct(t.online, t.voted)}% of votes`" />
        <KpiCard label="On-site" :value="fmtNumber(t.onsite)" :sub="`${pct(t.onsite, t.voted)}% of votes`" />
    </div>
    <section class="card card-pad mt-4">
        <h2 class="font-semibold">Turnout by college</h2>
        <ul class="mt-4 space-y-3">
            <li v-for="c in rows" :key="c.code" class="grid grid-cols-[minmax(64px,auto)_1fr_auto] items-center gap-3 sm:grid-cols-[220px_1fr_120px]">
                <span class="truncate text-sm" :title="c.name"
                    ><span class="text-ink font-medium">{{ c.code }}</span
                    ><span class="text-ink-3 hidden sm:inline"> · {{ c.name.replace('College of ', '') }}</span></span
                >
                <span class="bg-mute-bg h-3 overflow-hidden rounded-full" role="img" :aria-label="`${c.code} turnout ${c.pct}%`"
                    ><span class="bg-brand-600 block h-full rounded-full" :style="{ width: c.pct + '%' }"
                /></span>
                <span class="num text-right text-sm"
                    ><b class="text-ink">{{ c.pct }}%</b> <span class="text-ink-3">{{ fmtNumber(c.voted) }}/{{ fmtNumber(c.eligible) }}</span></span
                >
            </li>
        </ul>
        <button v-if="t.by_college.length > 6" class="link mt-4 text-sm" @click="showAll = !showAll">
            {{ showAll ? 'Show fewer' : 'Show all' }}
        </button>
    </section>
    <Callout tone="lock" class="mt-4">Candidate totals stay hidden until voting closes.</Callout>
</template>
