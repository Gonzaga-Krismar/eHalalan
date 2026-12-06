<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import StepIndicator from '@/components/ehalalan/StepIndicator.vue';
import { candidateTone } from '@/components/ehalalan/status';
import { useNow } from '@/composables/useNow';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtBytes, fmtDateTime, timeLeft } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';
import { Check, Download, FileCheck2, Upload } from 'lucide-vue-next';
import { computed, reactive, ref } from 'vue';

defineOptions({ layout: PublicLayout });
type Doc = { key: string; label: string };
const props = defineProps<{
    electionName: string;
    filing: { open: boolean; starts_at: string | null; ends_at: string | null };
    voter: { student_id: string; full_name: string; college: string; college_name: string; program: string; year_level: number };
    positions: { id: string; title: string; college: string | null; seats: number }[];
    parties: { id: string; name: string; acronym: string | null }[];
    documentTypes: Doc[];
    maxKb: number;
    candidacy: null | {
        id: string;
        position: string;
        party: string;
        status: string;
        status_label: string;
        submitted_at: string | null;
        reviewed_at: string | null;
        remarks: string | null;
        correction_deadline: string | null;
        platform: string | null;
        photo_status: string | null;
        documents: { type: string; label: string; name: string; size: number }[];
        materials: { id: string; title: string; status: string }[];
        checks_passed: number;
        checks_total: number;
    };
}>();
const now = useNow(30000);

// ---- Wizard (A.4) ----
const step = ref(0);
const form = useForm<{ position_id: string; party_id: string | null; platform: string; documents: Record<string, File> }>({
    position_id: props.positions[0]?.id ?? '',
    party_id: props.parties[0]?.id ?? null,
    platform: '',
    documents: {},
});
const docErrors = reactive<Record<string, string>>({});
function pick(type: string, e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    docErrors[type] = '';
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return (docErrors[type] = 'Use a PDF, JPG or PNG file.');
    if (f.size > props.maxKb * 1024) return (docErrors[type] = `This file is ${fmtBytes(f.size)}. The limit is ${fmtBytes(props.maxKb * 1024)}.`);
    form.documents = { ...form.documents, [type]: f };
}
const docsDone = computed(() => props.documentTypes.filter((d) => form.documents[d.key]).length);
const positionTitle = computed(() => props.positions.find((p) => p.id === form.position_id)?.title);
const submit = () => form.post('/candidacy', { forceFormData: true });

// ---- Dashboard ----
const c = computed(() => props.candidacy);
const timeline = computed(() => {
    const s = c.value?.status ?? '';
    return [
        { label: 'Submitted', done: true },
        { label: 'In review', done: s !== 'pending' },
        {
            label: s === 'rejected' ? 'Rejected' : s === 'needs_correction' ? 'Needs correction' : 'Qualified',
            done: ['qualified', 'rejected', 'needs_correction'].includes(s),
        },
    ];
});
const fix = useForm<{ documents: Record<string, File>; platform: string }>({ documents: {}, platform: '' });
const photo = useForm<{ photo: File | null }>({ photo: null });
const material = useForm<{ title: string; file: File | null }>({ title: '', file: null });
const withdrawing = ref(false);
</script>

<template>
    <Head title="Candidacy" />
    <div class="mx-auto max-w-2xl">
        <!-- Candidate dashboard -->
        <template v-if="c">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p class="eyebrow">{{ electionName }}</p>
                    <h1 class="text-xl font-semibold md:text-2xl">My candidacy</h1>
                </div>
                <StatusPill :tone="candidateTone[c.status]" :label="c.status_label" size="md" />
            </div>
            <div class="card card-pad mt-4">
                <p class="text-lg font-semibold">{{ c.position }}</p>
                <p class="text-ink-3">{{ c.party }} · submitted {{ fmtDateTime(c.submitted_at) }}</p>
                <ol class="mt-5 grid grid-cols-3 gap-2" aria-label="Application status">
                    <li v-for="(t, i) in timeline" :key="t.label" class="text-center">
                        <span
                            class="mx-auto grid size-8 place-items-center rounded-full text-sm font-semibold"
                            :class="t.done ? 'bg-brand-700 text-white' : 'border-line-strong text-ink-3 border'"
                            ><Check v-if="t.done" class="size-4" /><template v-else>{{ i + 1 }}</template></span
                        >
                        <span class="mt-1.5 block text-[13px]" :class="t.done ? 'text-ink font-medium' : 'text-ink-3'">{{ t.label }}</span>
                    </li>
                </ol>
                <p class="text-ink-3 mt-4 text-sm">Screening: {{ c.checks_passed }} of {{ c.checks_total }} qualifications checked.</p>
            </div>

            <Callout
                v-if="c.status === 'needs_correction'"
                tone="warn"
                class="mt-4"
                :title="`Fix by ${fmtDateTime(c.correction_deadline)} · ${timeLeft(c.correction_deadline, now)}`"
                >{{ c.remarks }}</Callout
            >
            <Callout v-else-if="c.status === 'rejected'" tone="bad" class="mt-4" title="Not approved">{{ c.remarks }}</Callout>
            <Callout v-else-if="c.status === 'qualified'" tone="ok" class="mt-4" title="You are qualified"
                >You will appear on the public candidates page and on the ballot.</Callout
            >

            <form
                v-if="c.status === 'needs_correction'"
                class="card card-pad mt-4 space-y-3"
                @submit.prevent="fix.post(`/candidacy/${c.id}/corrections`, { forceFormData: true })"
            >
                <h2 class="font-semibold">Upload corrections</h2>
                <div v-for="d in documentTypes" :key="d.key" class="flex items-center justify-between gap-3 text-sm">
                    <span>{{ d.label }}</span>
                    <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        class="max-w-[55%] text-[13px]"
                        :aria-label="`Replace ${d.label}`"
                        @change="fix.documents = { ...fix.documents, [d.key]: ($event.target as HTMLInputElement).files![0] }"
                    />
                </div>
                <p v-if="Object.keys(fix.errors).length" class="error-text">{{ Object.values(fix.errors)[0] }}</p>
                <button class="btn-primary w-full" :disabled="fix.processing || !Object.keys(fix.documents).length">Send corrections</button>
            </form>

            <div class="card card-pad mt-4">
                <h2 class="font-semibold">Documents received</h2>
                <ul class="divide-line mt-2 divide-y text-sm">
                    <li v-for="d in c.documents" :key="d.type" class="flex items-center justify-between gap-3 py-2">
                        <span class="flex items-center gap-2"><FileCheck2 class="text-ok-dot size-4" />{{ d.label }}</span
                        ><span class="text-ink-3">{{ fmtBytes(d.size) }}</span>
                    </li>
                </ul>
                <a :href="`/candidacy/${c.id}/receipt`" class="btn-secondary mt-4 w-full"><Download class="size-4" />Application receipt (PDF)</a>
            </div>

            <div v-if="c.status !== 'rejected'" class="mt-4 grid gap-4 sm:grid-cols-2">
                <form class="card card-pad space-y-3" @submit.prevent="photo.post(`/candidacy/${c.id}/photo`, { forceFormData: true })">
                    <div class="flex items-center justify-between">
                        <h2 class="font-semibold">Photo</h2>
                        <StatusPill
                            v-if="c.photo_status"
                            :tone="c.photo_status === 'approved' ? 'ok' : c.photo_status === 'rejected' ? 'bad' : 'info'"
                            :label="c.photo_status === 'pending' ? 'Pending approval' : c.photo_status"
                        />
                    </div>
                    <input
                        type="file"
                        accept=".jpg,.jpeg,.png"
                        class="text-sm"
                        aria-label="Candidate photo"
                        @change="photo.photo = ($event.target as HTMLInputElement).files?.[0] ?? null"
                    />
                    <p class="hint">Square, at least 200×200 px. Public only after ELECOM approves it.</p>
                    <p v-if="photo.errors.photo" class="error-text">{{ photo.errors.photo }}</p>
                    <button class="btn-secondary w-full" :disabled="!photo.photo || photo.processing"><Upload class="size-4" />Upload photo</button>
                </form>
                <form
                    class="card card-pad space-y-3"
                    @submit.prevent="material.post(`/candidacy/${c.id}/materials`, { forceFormData: true, onSuccess: () => material.reset() })"
                >
                    <h2 class="font-semibold">Campaign materials</h2>
                    <input v-model="material.title" class="input" placeholder="Title, e.g. Poster A" maxlength="120" aria-label="Material title" />
                    <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        class="text-sm"
                        aria-label="Material file"
                        @change="material.file = ($event.target as HTMLInputElement).files?.[0] ?? null"
                    />
                    <ul v-if="c.materials.length" class="text-sm">
                        <li v-for="m in c.materials" :key="m.id" class="flex justify-between py-1">
                            {{ m.title
                            }}<StatusPill :tone="m.status === 'approved' ? 'ok' : m.status === 'rejected' ? 'bad' : 'info'" :label="m.status" />
                        </li>
                    </ul>
                    <button class="btn-secondary w-full" :disabled="!material.file || !material.title || material.processing">
                        Upload for approval
                    </button>
                </form>
            </div>
            <button v-if="!['withdrawn', 'rejected'].includes(c.status)" class="btn-ghost text-bad-fg mt-6" @click="withdrawing = true">
                Withdraw my candidacy
            </button>
            <ReasonDialog
                :open="withdrawing"
                title="Withdraw your candidacy?"
                description="You will be removed from screening and from the public list."
                :require-reason="false"
                danger
                confirm-label="Withdraw"
                @close="withdrawing = false"
                @confirm="router.post(`/candidacy/${c.id}/withdraw`)"
            />
        </template>

        <!-- File candidacy wizard (A.4) -->
        <template v-else>
            <h1 class="text-xl font-semibold md:text-2xl">File candidacy</h1>
            <StepIndicator class="mt-4" :steps="['Position', 'Documents', 'Submit']" :current="step" />
            <div class="mt-4">
                <StatusPill v-if="filing.open" tone="ok" size="md">Filing open · closes {{ fmtDateTime(filing.ends_at) }}</StatusPill>
                <Callout v-else tone="lock" title="Filing is closed"
                    >Filing runs {{ fmtDateTime(filing.starts_at) }} to {{ fmtDateTime(filing.ends_at) }}. This form is read-only outside that
                    window.</Callout
                >
            </div>

            <fieldset :disabled="!filing.open" class="mt-4">
                <div v-show="step === 0" class="card card-pad space-y-5">
                    <div>
                        <label class="label" for="pos">Position</label>
                        <select id="pos" v-model="form.position_id" class="input">
                            <option v-for="p in positions" :key="p.id" :value="p.id">{{ p.title }}{{ p.college ? `, ${p.college}` : '' }}</option>
                        </select>
                        <p class="hint">University positions, plus positions for {{ voter.college_name }} only.</p>
                    </div>
                    <fieldset>
                        <legend class="label">Running as</legend>
                        <div class="space-y-2">
                            <label
                                v-for="pt in parties"
                                :key="pt.id"
                                class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4"
                                :class="form.party_id === pt.id ? 'border-brand-700 bg-brand-50 dark:bg-brand-950' : 'border-line'"
                            >
                                <input v-model="form.party_id" type="radio" :value="pt.id" class="accent-brand-700 size-5" /><span
                                    class="font-medium"
                                    >{{ pt.name }}</span
                                >
                            </label>
                            <label
                                class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4"
                                :class="form.party_id === null ? 'border-brand-700 bg-brand-50 dark:bg-brand-950' : 'border-line'"
                            >
                                <input v-model="form.party_id" type="radio" :value="null" class="accent-brand-700 size-5" /><span class="font-medium"
                                    >Independent</span
                                >
                            </label>
                        </div>
                    </fieldset>
                    <div>
                        <label class="label" for="plat">Plan of action</label>
                        <textarea
                            id="plat"
                            v-model="form.platform"
                            class="input"
                            rows="5"
                            minlength="20"
                            maxlength="5000"
                            placeholder="What will you do if elected? Students read this on your profile."
                        />
                        <p class="hint num">{{ form.platform.length }} / 5000</p>
                    </div>
                    <div class="bg-surface-2 text-ink-3 rounded-lg p-3 text-sm">
                        From the voter registry: <b class="text-ink-2">{{ voter.full_name }}</b> · <span class="mono">{{ voter.student_id }}</span> ·
                        {{ voter.program }}, Year {{ voter.year_level }}
                    </div>
                </div>

                <div v-show="step === 1" class="card card-pad">
                    <p class="text-ink-3 text-sm">
                        PDF, JPG or PNG, up to {{ fmtBytes(maxKb * 1024) }} each.
                        <span class="num">{{ docsDone }} of {{ documentTypes.length }}</span> attached.
                    </p>
                    <ul class="mt-3 space-y-2">
                        <li v-for="d in documentTypes" :key="d.key" class="border-line rounded-xl border p-3">
                            <div class="flex items-center justify-between gap-3">
                                <span class="flex items-center gap-2 text-[15px] font-medium"
                                    ><Check v-if="form.documents[d.key]" class="text-ok-dot size-4" />{{ d.label }}</span
                                >
                                <label class="btn-secondary btn-sm cursor-pointer"
                                    >{{ form.documents[d.key] ? 'Replace' : 'Choose file'
                                    }}<input type="file" class="sr-only" accept=".pdf,.jpg,.jpeg,.png" @change="pick(d.key, $event)"
                                /></label>
                            </div>
                            <p v-if="form.documents[d.key]" class="text-ink-3 mt-1 truncate text-[13px]">
                                {{ form.documents[d.key].name }} · {{ fmtBytes(form.documents[d.key].size) }}
                            </p>
                            <p v-if="docErrors[d.key] || formErr(form, `documents.${d.key}`)" class="error-text">
                                {{ docErrors[d.key] || formErr(form, `documents.${d.key}`) }}
                            </p>
                        </li>
                    </ul>
                    <div v-if="form.progress" class="bg-mute-bg mt-3 h-2 overflow-hidden rounded-full">
                        <div class="bg-brand-700 h-full" :style="{ width: form.progress.percentage + '%' }" />
                    </div>
                </div>

                <div v-show="step === 2" class="card card-pad space-y-3">
                    <h2 class="font-semibold">Review and submit</h2>
                    <dl class="divide-line divide-y text-sm">
                        <div class="flex justify-between py-2">
                            <dt class="text-ink-3">Position</dt>
                            <dd class="font-medium">{{ positionTitle }}</dd>
                        </div>
                        <div class="flex justify-between py-2">
                            <dt class="text-ink-3">Running as</dt>
                            <dd class="font-medium">{{ parties.find((p) => p.id === form.party_id)?.name ?? 'Independent' }}</dd>
                        </div>
                        <div class="flex justify-between py-2">
                            <dt class="text-ink-3">Documents</dt>
                            <dd class="num font-medium">{{ docsDone }} of {{ documentTypes.length }}</dd>
                        </div>
                    </dl>
                    <Callout v-if="formErr(form) || form.errors.platform || form.errors.position_id" tone="bad">{{
                        formErr(form) || form.errors.platform || form.errors.position_id
                    }}</Callout>
                    <p class="text-ink-3 text-[13px]">
                        By submitting, you certify the documents are genuine. ELECOM screens your application against Art. IV §3.
                    </p>
                </div>
            </fieldset>

            <div class="mt-5 flex gap-2">
                <button v-if="step > 0" class="btn-secondary h-12" @click="step--">Back</button>
                <button
                    v-if="step === 0"
                    class="btn-primary h-12 flex-1"
                    :disabled="!filing.open || !form.position_id || form.platform.length < 20"
                    @click="step = 1"
                >
                    Next: documents
                </button>
                <button v-else-if="step === 1" class="btn-primary h-12 flex-1" :disabled="docsDone < documentTypes.length" @click="step = 2">
                    Next: review
                </button>
                <button v-else class="btn-primary h-12 flex-1" :disabled="form.processing || !filing.open" @click="submit">Submit application</button>
            </div>
        </template>
    </div>
</template>
