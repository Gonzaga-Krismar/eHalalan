<script setup lang="ts">
import Modal from '@/components/ehalalan/Modal.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { useNow } from '@/composables/useNow';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDate, fmtFull, fmtNumber, timeLeft } from '@/lib/format';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Check, Clock } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: PublicLayout });
type Cand = { id: string; full_name: string; party: string; votes: number; status: string | null };
const props = defineProps<{
    electionName: string;
    positions: { id: string; title: string; seats: number; college: string | null; blank: number; tie: boolean; candidates: Cand[] }[];
    turnout: { eligible: number; voted: number; pct: number };
    certified_at: string;
    proclamation_by: string | null;
    window: { opens_at: string | null; closes_at: string | null };
    canFile: boolean;
}>();
const now = useNow(30000);
const showAll = ref(false);
const winners = (p: (typeof props.positions)[number]) => p.candidates.filter((c) => c.status === 'winner');
const mainList = computed(() => (showAll.value ? props.positions : props.positions.slice(0, 2)));
const hidden = computed(() => props.positions.length - mainList.value.length);
const ties = computed(() => props.positions.filter((p) => p.tie));
const windowOpen = computed(() => !!props.window.closes_at && new Date(props.window.closes_at).getTime() > now.value);
const progress = computed(() => {
    if (!props.window.opens_at || !props.window.closes_at) return 0;
    const a = new Date(props.window.opens_at).getTime(),
        b = new Date(props.window.closes_at).getTime();
    return Math.min(100, Math.max(0, ((now.value - a) / (b - a)) * 100));
});
const filing = ref(false);
const form = useForm({ type: 'complaint', subject: '', description: '', position_id: '' });
const submit = () =>
    form.post('/complaints', {
        preserveScroll: true,
        onSuccess: () => {
            filing.value = false;
            form.reset();
        },
    });
</script>

<template>
    <Head title="Official results" />
    <h1 class="mb-4 text-xl font-semibold md:text-2xl">Official results</h1>
    <div class="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
        <div class="space-y-4">
            <div class="card card-pad">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="eyebrow">{{ electionName }}</p>
                    <StatusPill tone="ok" :dot="false"><Check class="size-3.5" />Certified results</StatusPill>
                </div>
                <p class="mt-2 text-lg font-medium">Announced {{ fmtFull(certified_at) }}</p>
                <p v-if="proclamation_by" class="text-ink-3 text-sm">Proclamation by {{ fmtDate(proclamation_by) }}</p>
            </div>
            <div class="card overflow-hidden">
                <ul class="divide-line divide-y">
                    <li v-for="p in mainList" :key="p.id" class="px-5 py-4">
                        <p class="text-ink-3 text-sm">
                            {{ p.title }}<span v-if="p.college">, {{ p.college }}</span
                            ><span v-if="p.seats > 1"> · {{ p.seats }} seats</span>
                        </p>
                        <p v-if="p.tie" class="text-warn-fg mt-0.5 font-medium">Tie, for ELECOM</p>
                        <ul v-else class="mt-1 space-y-1">
                            <li v-for="w in winners(p)" :key="w.id" class="flex items-baseline justify-between gap-3">
                                <span class="text-ink text-[17px] font-medium"
                                    >{{ w.full_name }} <span class="text-ink-3 text-sm font-normal">· {{ w.party }}</span></span
                                >
                                <span class="num text-[17px]">{{ fmtNumber(w.votes) }}</span>
                            </li>
                            <li v-if="!winners(p).length" class="text-ink-3 text-sm">No winner (no votes cast).</li>
                        </ul>
                        <details v-if="showAll" class="mt-2 text-sm">
                            <summary class="text-ink-3 cursor-pointer">All candidates and blank votes</summary>
                            <table class="mt-2 w-full text-sm">
                                <tbody>
                                    <tr v-for="c in p.candidates" :key="c.id" class="border-line border-t">
                                        <td class="py-1.5">
                                            {{ c.full_name }} <span class="text-ink-3">· {{ c.party }}</span>
                                        </td>
                                        <td class="num py-1.5 text-right">{{ fmtNumber(c.votes) }}</td>
                                    </tr>
                                    <tr class="border-line text-ink-3 border-t">
                                        <td class="py-1.5">Blank</td>
                                        <td class="num py-1.5 text-right">{{ fmtNumber(p.blank) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </details>
                    </li>
                    <li v-if="hidden > 0">
                        <button class="text-ink-3 hover:bg-surface-2 w-full px-5 py-3.5 text-left text-sm" @click="showAll = true">
                            + {{ hidden }} more {{ hidden === 1 ? 'seat' : 'seats' }}
                        </button>
                    </li>
                    <li v-for="p in ties.filter((t) => !mainList.includes(t))" :key="'t' + p.id" class="px-5 py-4">
                        <p class="text-ink-3 text-sm">
                            {{ p.title }}<span v-if="p.college">, {{ p.college }}</span>
                        </p>
                        <p class="text-warn-fg font-medium">Tie, for ELECOM</p>
                    </li>
                </ul>
            </div>
            <p class="num text-ink-3 text-sm">Turnout {{ fmtNumber(turnout.voted) }} of {{ fmtNumber(turnout.eligible) }} ({{ turnout.pct }}%)</p>
        </div>

        <div class="card card-pad self-start">
            <div class="flex items-center justify-between gap-2">
                <h2 class="font-semibold">Complaints or recount motions</h2>
                <StatusPill v-if="windowOpen" tone="warn" :dot="false"
                    ><Clock class="size-3.5" /><span aria-live="polite">{{ timeLeft(window.closes_at, now) }}</span></StatusPill
                >
                <StatusPill v-else tone="mute" label="Closed" />
            </div>
            <p class="text-ink-2 mt-3">File within 24 hours of this announcement.</p>
            <div
                class="bg-mute-bg mt-4 h-2 overflow-hidden rounded-full"
                role="progressbar"
                :aria-valuenow="Math.round(progress)"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="Time used in the 24-hour window"
            >
                <div class="bg-gold-500 h-full rounded-full" :style="{ width: progress + '%' }" />
            </div>
            <button v-if="canFile" class="btn-secondary mt-4 w-full" :disabled="!windowOpen" @click="filing = true">File a complaint</button>
            <Link v-else-if="windowOpen" href="/vote?intent=account" class="btn-secondary mt-4 w-full">Sign in to file a complaint</Link>
            <button v-else class="btn-secondary mt-4 w-full" disabled>File a complaint</button>
        </div>
    </div>

    <Modal
        :open="filing"
        title="File a complaint or recount motion"
        description="ELECOM reviews every filing and contacts you by email."
        @close="filing = false"
    >
        <form id="complaint" class="space-y-4" @submit.prevent="submit">
            <fieldset>
                <legend class="label">Type</legend>
                <div class="flex gap-2">
                    <label class="chip" :class="form.type === 'complaint' && 'chip-active'"
                        ><input v-model="form.type" type="radio" value="complaint" class="sr-only" />Complaint</label
                    >
                    <label class="chip" :class="form.type === 'recount_motion' && 'chip-active'"
                        ><input v-model="form.type" type="radio" value="recount_motion" class="sr-only" />Recount motion</label
                    >
                </div>
            </fieldset>
            <div v-if="form.type === 'recount_motion'">
                <label class="label" for="pos">Position (optional)</label>
                <select id="pos" v-model="form.position_id" class="input">
                    <option value="">Not about one position</option>
                    <option v-for="p in positions" :key="p.id" :value="p.id">{{ p.title }}{{ p.college ? ', ' + p.college : '' }}</option>
                </select>
            </div>
            <div>
                <label class="label" for="subj">Subject</label><input id="subj" v-model="form.subject" class="input" required maxlength="190" />
            </div>
            <div>
                <label class="label" for="desc">What happened?</label
                ><textarea id="desc" v-model="form.description" class="input" rows="4" required />
            </div>
            <p v-if="formErr(form)" class="error-text">{{ formErr(form) }}</p>
        </form>
        <template #footer>
            <button class="btn-secondary" @click="filing = false">Cancel</button>
            <button type="submit" form="complaint" class="btn-primary" :disabled="form.processing">File</button>
        </template>
    </Modal>
</template>
