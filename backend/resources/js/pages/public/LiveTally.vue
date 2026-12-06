<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { Head } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted } from 'vue';
import { router } from '@inertiajs/vue3';

defineOptions({ layout: PublicLayout });
defineProps<{
    election: { name: string; status: string } | null;
    liveTally: {
        status: 'off' | 'pending' | 'on' | 'paused' | 'frozen' | 'recovery';
        positions: { position: string; candidates: { label: string; votes: number }[] }[];
        updatedAt: string | null;
        pausedReason: string | null;
    };
    turnout: { eligible: number; voted: number; pct: number; updated_at: string } | null;
}>();
let refreshTimer: ReturnType<typeof setInterval>;
onMounted(() => (refreshTimer = setInterval(() => router.reload({ only: ['liveTally'] }), 60_000)));
onBeforeUnmount(() => clearInterval(refreshTimer));
</script>

<template>
    <Head title="Live tally" />
    <section class="mx-auto max-w-3xl">
        <p class="eyebrow">{{ election?.name ?? 'eHALALAN' }}</p>
        <h1 class="mt-2 text-2xl font-semibold">Live tally</h1>
        <div v-if="turnout && liveTally.status !== 'recovery'" class="card card-pad mt-5">
            <h2 class="font-semibold">Turnout</h2>
            <p class="num mt-2 text-2xl font-semibold">{{ fmtNumber(turnout.voted) }} of {{ fmtNumber(turnout.eligible) }} voters · {{ turnout.pct }}%</p>
        </div>
        <div v-if="liveTally.status === 'recovery'" class="card card-pad mt-5 border border-warn-fg/30 text-warn-fg" role="status">
            Voting is closed for now while election records are reconciled. The live tally is unavailable.
        </div>
        <div v-else-if="liveTally.status === 'off' || liveTally.status === 'pending'" class="card card-pad mt-5">
            <h2 class="font-semibold">Unofficial live tally is off</h2>
            <p class="text-ink-3 mt-2 text-sm">Only turnout is available during voting. Candidate totals are shown here only after authorized approval.</p>
        </div>
        <div v-else-if="liveTally.status === 'paused'" class="card card-pad mt-5" role="status">
            <h2 class="font-semibold">Live tally paused</h2>
            <p class="text-ink-3 mt-2 text-sm">{{ liveTally.pausedReason }}</p>
            <p v-if="liveTally.updatedAt" class="text-ink-3 mt-2 text-sm">Last snapshot: {{ fmtDateTime(liveTally.updatedAt) }}</p>
        </div>
        <div v-else class="mt-5">
            <div class="card card-pad">
                <p class="text-warn-fg font-semibold">UNOFFICIAL · Live tally · Not certified</p>
                <p class="text-ink-3 mt-1 text-sm">
                    Candidate names are hidden. Labels are shuffled and totals update every 30 minutes.
                    <span v-if="liveTally.updatedAt">Last updated {{ fmtDateTime(liveTally.updatedAt) }}.</span>
                    <span v-if="liveTally.status === 'frozen'"> This snapshot is frozen because voting has closed.</span>
                </p>
            </div>
            <ul class="mt-4 space-y-4">
                <li v-for="position in liveTally.positions" :key="position.position" class="card card-pad">
                    <h2 class="font-semibold">{{ position.position }}</h2>
                    <ul class="mt-3 space-y-3">
                        <li v-for="candidate in position.candidates" :key="candidate.label">
                            <div class="flex items-center justify-between gap-3 text-sm">
                                <span>{{ candidate.label }}</span>
                                <span class="num">{{ fmtNumber(candidate.votes) }}</span>
                            </div>
                            <div class="bg-mute-bg mt-1 h-2 overflow-hidden rounded-full" aria-hidden="true">
                                <div
                                    class="bg-brand-500 h-full rounded-full"
                                    :style="{
                                        width: `${Math.max(3, (candidate.votes / Math.max(1, ...position.candidates.map((item) => item.votes))) * 100)}%`,
                                    }"
                                />
                            </div>
                        </li>
                    </ul>
                </li>
                <li v-if="!liveTally.positions.length" class="card card-pad text-ink-3 text-sm">No contested positions are available in the live tally.</li>
            </ul>
        </div>
    </section>
</template>
