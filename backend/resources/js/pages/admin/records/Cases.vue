<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { caseLabel, caseTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDate, fmtDateTime } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, router, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Row = {
    id: string;
    type: string;
    type_label: string;
    subject: string;
    status: string;
    filed_at: string;
    within_deadline: boolean | null;
    reported_by_type: string;
    respondent_type: string | null;
    respondent: string | null;
    position: string | null;
    steps_done: number;
    is_offense: boolean;
};
type Sel = Row & {
    description: string | null;
    resolution: string | null;
    steps: { key: string; label: string; done_at: string | null; by: string | null }[];
    offense_count: number | null;
    sanctions: { offense_level: string; offense_number: number; decision: string; disqualified: boolean }[];
};
const props = defineProps<{
    items: Paginated<Row>;
    selected: Sel | null;
    types: Record<string, string>;
    parties: { id: string; name: string }[];
    candidates: { id: string; full_name: string }[];
    positions: { id: string; title: string }[];
    recount: null | { matches: boolean; summary: string; differences: { position: string; candidate: string; certified: number; recount: number }[] };
}>();
const select = (id: string) =>
    router.get(
        '/admin/records/cases',
        { selected: id, page: props.items.current_page },
        { preserveState: true, preserveScroll: true, only: ['selected', 'recount'] },
    );
const s = computed(() => props.selected);
const stepsDone = computed(() => s.value?.steps.filter((x) => x.done_at).length ?? 0);
const nextStep = computed(() => s.value?.steps.find((x) => !x.done_at)?.key);
const decided = computed(() => ['resolved', 'sanctioned', 'dismissed'].includes(s.value?.status ?? ''));
const canDecide = computed(() => !!s.value && !decided.value && (!s.value.is_offense || stepsDone.value === 3));
const step = (key: string) => router.post(`/admin/records/cases/${s.value!.id}/steps`, { step: key }, { preserveScroll: true });
const runRecount = () => router.post(`/admin/records/cases/${s.value!.id}/recount`, {}, { preserveScroll: true });
const statusText = (r: Row) => {
    if (r.type === 'recount_motion' || r.type === 'complaint')
        return `${r.within_deadline ? 'Within 24 h ✓' : r.within_deadline === false ? 'Late' : ''}${r.within_deadline !== null ? ', ' : ''}${caseLabel[r.status]}`;
    return caseLabel[r.status];
};

const logging = ref(false);
const log = useForm({ type: 'complaint', subject: '', description: '', respondent_type: '', respondent_id: '', position_id: '' });
const deciding = ref(false);
const decision = useForm({ outcome: 'resolve', decision: '' });
const openDecision = () => {
    decision.defaults({ outcome: s.value?.is_offense ? 'sanction' : 'resolve', decision: '' }).reset();
    deciding.value = true;
};
const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`;
</script>

<template>
    <Head title="Complaints and motions" />
    <PageHeader title="Complaints and motions" :crumbs="[{ label: 'Records' }, { label: 'Complaints and motions' }]">
        <template #actions><button class="btn-primary" @click="logging = true">Log complaint</button></template>
    </PageHeader>
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Filed</th>
                    <th>Type</th>
                    <th>Subject</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="r in items.data"
                    :key="r.id"
                    class="row-link"
                    :class="s?.id === r.id && 'row-selected'"
                    tabindex="0"
                    @click="select(r.id)"
                    @keydown.enter="select(r.id)"
                >
                    <td class="num whitespace-nowrap">{{ fmtDateTime(r.filed_at) }}</td>
                    <td class="text-ink font-medium">
                        {{ r.type_label }}
                        <p v-if="r.reported_by_type === 'voter'" class="text-ink-3 text-[12px] font-normal">Filed by a student</p>
                    </td>
                    <td>
                        {{ r.respondent ? `${r.respondent}, ` : '' }}{{ r.subject
                        }}<span v-if="r.position" class="text-ink-3"> · {{ r.position }}</span>
                    </td>
                    <td><StatusPill :tone="r.status === 'sanctioned' ? 'warn' : caseTone[r.status]" :label="statusText(r)" /></td>
                </tr>
            </tbody>
        </table>
        <EmptyState
            v-if="!items.data.length"
            title="No complaints or motions"
            text="Students can file within 24 hours after results. Staff can log offenses any time."
        />
    </div>
    <Pagination :meta="items" />

    <template v-if="s">
        <div class="mt-5 grid gap-4 lg:grid-cols-2">
            <section class="card card-pad">
                <h2 class="font-semibold">{{ s.type_label }} · {{ s.subject }}</h2>
                <p class="text-ink-3 mt-1 text-sm">
                    Filed {{ fmtDateTime(s.filed_at) }}<template v-if="s.respondent"> · respondent {{ s.respondent }}</template>
                </p>
                <p v-if="s.description" class="text-ink-2 mt-3 whitespace-pre-line">{{ s.description }}</p>
                <Callout v-if="s.resolution" tone="info" class="mt-3" title="Resolution">{{ s.resolution }}</Callout>
            </section>
            <section v-if="s.is_offense" class="card card-pad">
                <div class="flex items-center justify-between">
                    <h2 class="font-semibold">Due process · Art. VI §7</h2>
                    <span class="num text-ink-3 text-sm">{{ stepsDone }} of 3</span>
                </div>
                <div class="bg-mute-bg mt-3 h-2 overflow-hidden rounded-full">
                    <div class="bg-brand-700 h-full" :style="{ width: (stepsDone / 3) * 100 + '%' }" />
                </div>
                <ul class="mt-3 space-y-1">
                    <li v-for="st in s.steps" :key="st.key">
                        <label class="flex min-h-10 items-center gap-3"
                            ><input
                                type="checkbox"
                                class="accent-brand-700 size-5"
                                :checked="!!st.done_at"
                                :disabled="!!st.done_at || st.key !== nextStep || decided"
                                @change="step(st.key)"
                            /><span :class="st.done_at ? 'text-ink' : 'text-ink-2'">{{ st.label }}</span
                            ><span v-if="st.done_at" class="text-ink-3 ml-auto text-[12px]">{{ fmtDate(st.done_at) }} · {{ st.by }}</span></label
                        >
                    </li>
                </ul>
            </section>
            <section v-if="s.is_offense && s.respondent" class="card card-pad">
                <h2 class="font-semibold">Offense count · {{ s.respondent }}</h2>
                <p class="num mt-2 text-3xl font-semibold">{{ s.offense_count }} of 3</p>
                <div class="bg-mute-bg mt-3 h-2 overflow-hidden rounded-full">
                    <div class="bg-gold-500 h-full" :style="{ width: Math.min(100, ((s.offense_count ?? 0) / 3) * 100) + '%' }" />
                </div>
                <p class="text-ink-3 mt-2 text-sm">Minor offenses · the 3rd means disqualification</p>
                <ul v-if="s.sanctions.length" class="mt-3 text-sm">
                    <li v-for="(x, i) in s.sanctions" :key="i">
                        {{ ordinal(x.offense_number) }} {{ x.offense_level }} offense: {{ x.decision }}
                        <StatusPill v-if="x.disqualified" tone="bad" label="Disqualified" />
                    </li>
                </ul>
            </section>
            <section v-if="recount" class="card card-pad">
                <h2 class="font-semibold">Recount result</h2>
                <Callout :tone="recount.matches ? 'ok' : 'bad'" class="mt-2">{{ recount.summary }}</Callout>
                <table v-if="recount.differences.length" class="mt-3 w-full text-sm">
                    <tr v-for="(d, i) in recount.differences" :key="i" class="border-line border-t">
                        <td class="py-1.5">{{ d.position }} · {{ d.candidate }}</td>
                        <td class="num text-right">{{ d.certified }} → {{ d.recount }}</td>
                    </tr>
                </table>
            </section>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-3">
            <button v-if="s.type === 'recount_motion' || s.type === 'complaint'" class="btn-secondary" @click="runRecount">Run recount</button>
            <button class="btn-primary" :disabled="!canDecide" @click="openDecision">Record ELECOM decision</button>
            <p v-if="s.is_offense && stepsDone < 3 && !decided" class="text-ink-3 text-sm">Complete all three due process steps first.</p>
        </div>
    </template>

    <Modal :open="logging" title="Log a complaint, motion or offense" @close="logging = false">
        <form
            id="log"
            class="space-y-4"
            @submit.prevent="
                log.post('/admin/records/cases', {
                    onSuccess: () => {
                        logging = false;
                        log.reset();
                    },
                })
            "
        >
            <div>
                <label class="label" for="lt">Type</label
                ><select id="lt" v-model="log.type" class="input">
                    <option v-for="(l, k) in types" :key="k" :value="k">{{ l }}</option>
                </select>
            </div>
            <div v-if="['minor_offense', 'grave_offense', 'complaint'].includes(log.type)" class="grid grid-cols-[140px_1fr] gap-2">
                <div>
                    <label class="label" for="rt">Respondent</label
                    ><select id="rt" v-model="log.respondent_type" class="input">
                        <option value="">None</option>
                        <option value="party">Party</option>
                        <option value="candidate">Candidate</option>
                    </select>
                </div>
                <div v-if="log.respondent_type">
                    <label class="label" for="ri">&nbsp;</label
                    ><select id="ri" v-model="log.respondent_id" class="input" required>
                        <option value="" disabled>Choose…</option>
                        <option
                            v-for="x in log.respondent_type === 'party' ? parties : candidates.map((c) => ({ id: c.id, name: c.full_name }))"
                            :key="x.id"
                            :value="x.id"
                        >
                            {{ x.name }}
                        </option>
                    </select>
                </div>
            </div>
            <div v-if="log.type === 'recount_motion'">
                <label class="label" for="lp">Position</label
                ><select id="lp" v-model="log.position_id" class="input">
                    <option value="">Not about one position</option>
                    <option v-for="p in positions" :key="p.id" :value="p.id">{{ p.title }}</option>
                </select>
            </div>
            <div>
                <label class="label" for="ls">Subject</label
                ><input id="ls" v-model="log.subject" class="input" required placeholder="e.g. Posters outside approved areas" />
            </div>
            <div><label class="label" for="ld">Details</label><textarea id="ld" v-model="log.description" class="input" rows="3" /></div>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="logging = false">Cancel</button
            ><button form="log" class="btn-primary" :disabled="log.processing">Log</button></template
        >
    </Modal>

    <Modal :open="deciding" title="Record ELECOM decision" description="Saved to the case and the audit log." @close="deciding = false">
        <form
            id="dec"
            class="space-y-4"
            @submit.prevent="decision.post(`/admin/records/cases/${s!.id}/decision`, { preserveScroll: true, onSuccess: () => (deciding = false) })"
        >
            <fieldset class="flex flex-wrap gap-2">
                <legend class="label">Outcome</legend>
                <label v-if="s?.is_offense && s?.respondent" class="chip" :class="decision.outcome === 'sanction' && 'chip-active'"
                    ><input v-model="decision.outcome" type="radio" value="sanction" class="sr-only" />Sanction</label
                >
                <label class="chip" :class="decision.outcome === 'resolve' && 'chip-active'"
                    ><input v-model="decision.outcome" type="radio" value="resolve" class="sr-only" />Resolve</label
                >
                <label class="chip" :class="decision.outcome === 'dismiss' && 'chip-active'"
                    ><input v-model="decision.outcome" type="radio" value="dismiss" class="sr-only" />Dismiss</label
                >
            </fieldset>
            <Callout v-if="decision.outcome === 'sanction' && s?.type === 'minor_offense' && (s?.offense_count ?? 0) >= 2" tone="bad"
                >This would be the 3rd minor offense: the respondent is disqualified.</Callout
            >
            <div><label class="label" for="dd">Decision</label><textarea id="dd" v-model="decision.decision" class="input" rows="4" required /></div>
            <p v-if="formErr(decision)" class="error-text">{{ formErr(decision) }}</p>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="deciding = false">Cancel</button
            ><button form="dec" class="btn-primary" :disabled="decision.processing">Record decision</button></template
        >
    </Modal>
</template>
