<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { reportLabel, reportTone } from '@/components/ehalalan/status';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';
import { AlertTriangle, Check, Download, RefreshCw } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Cand = { id: string; full_name: string; party: string; electronic: number; paper: number; votes: number; status: 'winner' | 'tie' | null };
type Pos = {
    id: string;
    title: string;
    seats: number;
    college: string | null;
    candidates: Cand[];
    blank: number;
    tie: null | { candidate_ids: string[]; open_seats: number; votes: number; resolved: boolean; method: string | null; notes: string | null };
};
const props = defineProps<{
    report: null | {
        id: string;
        version: number;
        status: string;
        generated_at: string;
        totals: { positions: Pos[]; turnout: { eligible: number; voted: number; pct: number } };
        receipts: number;
        ballots: number;
        participations: number;
        eligible: number;
        reconciled: boolean;
        prepared_by: string;
        prepared_by_id: string;
        reviewed_by: string | null;
        certified_by: string | null;
        certified_at: string | null;
    };
    versions: { id: string; version: number; status: string; generated_at: string; reconciled: boolean }[];
    votingClosed: boolean;
}>();
const { can, staff } = useShared();
const r = computed(() => props.report);
const hasPaper = computed(() => r.value?.totals.positions.some((p) => p.candidates.some((c) => c.paper > 0)));
const openTies = computed(() => r.value?.totals.positions.filter((p) => p.tie && !p.tie.resolved) ?? []);
const generate = () => router.post('/admin/tally/canvass', {}, { preserveScroll: true });
const send = () => router.post(`/admin/tally/canvass/${r.value!.id}/send`, {}, { preserveScroll: true });
const certifying = ref(false);
const certify = () =>
    router.post('/admin/results/certify', { report_id: r.value!.id }, { preserveScroll: true, onFinish: () => (certifying.value = false) });
const iPrepared = computed(() => r.value?.prepared_by_id === staff.value?.id);
const tiePos = ref<Pos | null>(null);
const tie = useForm<{ position_id: string; winner_ids: string[]; method: string; notes: string }>({
    position_id: '',
    winner_ids: [],
    method: 'Drawing of lots',
    notes: '',
});
const openTie = (p: Pos) => {
    tiePos.value = p;
    tie.defaults({ position_id: p.id, winner_ids: [], method: 'Drawing of lots', notes: '' }).reset();
};
</script>

<template>
    <Head title="Canvass report" />
    <PageHeader :title="r ? `Canvass report · v${r.version}` : 'Canvass report'" :crumbs="[{ label: 'Tally' }, { label: 'Canvass report' }]">
        <template v-if="r" #chip><StatusPill :tone="reportTone[r.status]" :label="reportLabel[r.status]" /></template>
        <template #actions>
            <a v-if="r" :href="`/admin/tally/canvass/${r.id}/pdf`" class="btn-secondary"><Download class="size-4" />Export watcher copy</a>
            <button v-if="votingClosed && r?.status !== 'certified'" class="btn-secondary" @click="generate">
                <RefreshCw class="size-4" />{{ r ? 'Recompute from ballots' : 'Generate canvass' }}
            </button>
            <button v-if="r?.status === 'draft'" class="btn-secondary" :disabled="!r.reconciled || openTies.length > 0" @click="send">
                Send for proclamation
            </button>
            <button
                v-if="r && can('tally.certify') && r.status !== 'certified'"
                class="btn-primary"
                :disabled="r.status !== 'for_proclamation' || iPrepared"
                :title="iPrepared ? 'You prepared this report; another officer must certify' : undefined"
                @click="certifying = true"
            >
                Certify report
            </button>
        </template>
    </PageHeader>

    <Callout v-if="!votingClosed" tone="lock" title="Candidate totals stay hidden until voting closes"
        >The canvass is generated from the anonymous ballots after Voting control closes the election.</Callout
    >
    <div v-else-if="!r" class="card">
        <EmptyState title="No canvass yet" text="Generate it from the ballots. Every generation is kept as a new version."
            ><button class="btn-primary" @click="generate">Generate canvass</button></EmptyState
        >
    </div>

    <template v-if="r">
        <div class="mb-4 flex flex-wrap gap-2">
            <StatusPill v-if="r.reconciled" tone="ok" :dot="false" size="md"
                ><Check class="size-4" />Receipts {{ fmtNumber(r.receipts) }} = ballots {{ fmtNumber(r.ballots) }}</StatusPill
            >
            <StatusPill tone="mute" size="md">Turnout {{ r.totals.turnout.pct }}%</StatusPill>
            <StatusPill tone="mute" size="md">Generated {{ fmtDateTime(r.generated_at) }}</StatusPill>
            <StatusPill v-if="hasPaper" tone="info" size="md">Includes verified paper tallies</StatusPill>
        </div>
        <Callout v-if="!r.reconciled" tone="bad" class="mb-4" title="Results held: counts do not match">
            Receipts {{ fmtNumber(r.receipts) }}, ballots {{ fmtNumber(r.ballots) }}, participations {{ fmtNumber(r.participations) }}. An incident
            was opened automatically. Do not proclaim until it is resolved.
        </Callout>
        <Callout v-if="openTies.length" tone="warn" class="mb-4" title="Tie · ELECOM decides"
            >Resolve {{ openTies.length }} tie{{ openTies.length > 1 ? 's' : '' }} before sending for proclamation.</Callout
        >
        <Callout v-if="r.status === 'certified'" tone="ok" class="mb-4" title="Certified and published"
            >Certified by {{ r.certified_by }} on {{ fmtDateTime(r.certified_at) }}. The complaint window is open for 24 hours.</Callout
        >

        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th class="w-[28%]">Position</th>
                        <th>Candidate</th>
                        <th v-if="hasPaper" class="text-right">Electronic</th>
                        <th v-if="hasPaper" class="text-right">Paper</th>
                        <th class="text-right">Votes</th>
                    </tr>
                </thead>
                <tbody v-for="p in r.totals.positions" :key="p.id" class="border-line border-b-2 last:border-0">
                    <tr v-for="(c, i) in p.candidates" :key="c.id" :class="c.status === 'tie' && 'bg-warn-bg/60'">
                        <td v-if="i === 0" :rowspan="p.candidates.length + 1" class="bg-surface text-ink font-semibold">
                            {{ p.title }}<span v-if="p.college">, {{ p.college }}</span>
                            <p class="text-ink-3 text-[12px] font-normal">{{ p.seats }} {{ p.seats > 1 ? 'seats' : 'seat' }}</p>
                            <button v-if="p.tie && !p.tie.resolved && r.status === 'draft'" class="btn-secondary btn-sm mt-2" @click="openTie(p)">
                                Resolve tie
                            </button>
                            <p v-if="p.tie?.resolved" class="text-ink-3 mt-1 text-[12px] font-normal">Tie resolved: {{ p.tie.method }}</p>
                        </td>
                        <td>
                            <span class="text-ink">{{ c.full_name }}</span> <span class="text-ink-3 text-[13px]">· {{ c.party }}</span>
                            <StatusPill v-if="c.status === 'winner'" tone="ok" label="Highest" class="ml-2" />
                            <span v-if="c.status === 'tie'" class="text-warn-fg ml-2 inline-flex items-center gap-1 text-[13px] font-medium"
                                ><AlertTriangle class="size-4" />Tie · ELECOM decides</span
                            >
                        </td>
                        <td v-if="hasPaper" class="num text-right">{{ fmtNumber(c.electronic) }}</td>
                        <td v-if="hasPaper" class="num text-right">{{ fmtNumber(c.paper) }}</td>
                        <td class="num text-ink text-right font-medium">{{ fmtNumber(c.votes) }}</td>
                    </tr>
                    <tr>
                        <td v-if="!p.candidates.length" class="text-ink font-semibold">
                            {{ p.title }}<span v-if="p.college">, {{ p.college }}</span>
                            <p class="text-ink-3 text-[12px] font-normal">No qualified candidates</p>
                        </td>
                        <td class="text-ink-3">Blank</td>
                        <td v-if="hasPaper" />
                        <td v-if="hasPaper" />
                        <td class="num text-ink-3 text-right">{{ fmtNumber(p.blank) }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p class="text-ink-3 mt-3 text-sm">
            Prepared by {{ r.prepared_by }}<template v-if="r.reviewed_by"> · sent for proclamation by {{ r.reviewed_by }}</template
            >. Totals are recomputed from ballots and never edited by hand.
        </p>

        <details v-if="versions.length > 1" class="mt-4 text-sm">
            <summary class="cursor-pointer font-medium">All versions ({{ versions.length }})</summary>
            <ul class="mt-2 space-y-1">
                <li v-for="v in versions" :key="v.id" class="flex gap-3">
                    <span class="mono">v{{ v.version }}</span
                    ><StatusPill :tone="reportTone[v.status]" :label="reportLabel[v.status]" /><span class="text-ink-3">{{
                        fmtDateTime(v.generated_at)
                    }}</span>
                </li>
            </ul>
        </details>
    </template>

    <ReasonDialog
        :open="certifying"
        title="Certify and publish results?"
        description="Results become public immediately and the 24-hour complaint window starts. This cannot be undone."
        :require-reason="false"
        confirm-label="Certify report"
        @close="certifying = false"
        @confirm="certify"
    >
        <p class="text-ink-2 text-sm">Four-eyes rule: you did not prepare this report. Your name is recorded as certifier.</p>
    </ReasonDialog>

    <Modal
        :open="!!tiePos"
        :title="`Resolve tie · ${tiePos?.title ?? ''}`"
        :description="`Choose ${tiePos?.tie?.open_seats} of the tied candidates. The decision and method are audited.`"
        @close="tiePos = null"
    >
        <form id="tie" class="space-y-4" @submit.prevent="tie.post('/admin/tally/ties', { preserveScroll: true, onSuccess: () => (tiePos = null) })">
            <fieldset class="space-y-2">
                <legend class="label">Winner{{ (tiePos?.tie?.open_seats ?? 1) > 1 ? 's' : '' }}</legend>
                <label
                    v-for="c in tiePos?.candidates.filter((x) => x.status === 'tie')"
                    :key="c.id"
                    class="border-line flex items-center gap-3 rounded-lg border px-3 py-2.5"
                >
                    <input v-model="tie.winner_ids" type="checkbox" :value="c.id" class="accent-brand-700 size-5" />{{ c.full_name }}
                    <span class="num text-ink-3 ml-auto">{{ fmtNumber(c.votes) }}</span>
                </label>
            </fieldset>
            <div>
                <label class="label" for="tm">Method</label
                ><select id="tm" v-model="tie.method" class="input">
                    <option>Drawing of lots</option>
                    <option>Toss coin</option>
                    <option>Special election</option>
                    <option>Other (see notes)</option>
                </select>
            </div>
            <div>
                <label class="label" for="tn">Notes (who witnessed, where, when)</label
                ><textarea id="tn" v-model="tie.notes" class="input" rows="3" required />
            </div>
            <p v-if="formErr(tie)" class="error-text">{{ formErr(tie) }}</p>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="tiePos = null">Cancel</button
            ><button form="tie" class="btn-primary" :disabled="tie.processing || tie.winner_ids.length !== tiePos?.tie?.open_seats">
                Record decision
            </button></template
        >
    </Modal>
</template>
