<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { activationLabel, activationTone, candidateTone, caseLabel, caseTone, correctionLabel, correctionTone } from '@/components/ehalalan/status';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: PublicLayout });
const props = defineProps<{
    voter: {
        student_id: string;
        full_name: string;
        college: string;
        college_name: string;
        program: string;
        year_level: number;
        enrollment_status: string;
        email: string | null;
        activation: string;
    };
    hasVoted: boolean;
    canVote: boolean;
    recoveryMode: boolean;
    corrections: {
        id: string;
        change_type: string;
        changes: Record<string, { from: unknown; to: unknown }>;
        status: string;
        note: string;
        review_note: string | null;
        created_at: string;
    }[];
    candidacy: { id: string; position: string; status: string; status_label: string } | null;
    complaintWindow: { open: boolean; closes_at: string | null } | null;
    positions: { id: string; title: string }[];
    myCases: { id: string; type: string; subject: string; status: string; filed_at: string }[];
    colleges: { code: string; name: string }[];
    frozen: boolean;
}>();
const fixing = ref(false);
const form = useForm<{ full_name: string; college: string; program: string; year_level: number | null; note: string; evidence: File | null }>({
    full_name: props.voter.full_name,
    college: props.voter.college,
    program: props.voter.program,
    year_level: props.voter.year_level,
    note: '',
    evidence: null,
});
const submitFix = () =>
    form.post('/me/corrections', {
        forceFormData: true,
        onSuccess: () => {
            fixing.value = false;
            form.reset('note', 'evidence');
        },
    });
const filing = ref(false);
const complaint = useForm({ type: 'complaint', subject: '', description: '', position_id: '' });
const fieldLabel: Record<string, string> = {
    full_name: 'Name',
    college: 'College',
    program: 'Program',
    year_level: 'Year level',
    enrollment_status: 'Enrollment',
};
const changeText = (c: (typeof props.corrections)[number]) =>
    c.change_type === 'remove'
        ? 'Remove from list'
        : Object.entries(c.changes)
              .map(([k, v]) => `${fieldLabel[k] ?? k}: ${v.from} → ${v.to}`)
              .join('; ');
const rows = computed(() => [
    ['Student ID', props.voter.student_id],
    ['College', props.voter.college_name],
    ['Program', props.voter.program],
    ['Year level', `Year ${props.voter.year_level}`],
    ['Email', props.voter.email ?? '—'],
]);
</script>

<template>
    <Head title="My account" />
    <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
            <h1 class="text-xl font-semibold md:text-2xl">{{ voter.full_name }}</h1>
            <p class="text-ink-3">Your voter record</p>
        </div>
        <Link href="/vote/logout" method="post" as="button" class="btn-secondary btn-sm">Sign out</Link>
    </div>
    <div class="mt-5 grid gap-4 lg:grid-cols-2">
        <div class="card card-pad">
            <div class="flex items-center justify-between gap-2">
                <h2 class="font-semibold">Voter record</h2>
                <StatusPill :tone="activationTone[voter.activation]" :label="activationLabel[voter.activation]" />
            </div>
            <dl class="divide-line mt-3 divide-y text-sm">
                <div v-for="[k, v] in rows" :key="k" class="flex justify-between gap-3 py-2">
                    <dt class="text-ink-3">{{ k }}</dt>
                    <dd class="text-right font-medium" :class="k === 'Student ID' && 'mono'">{{ v }}</dd>
                </div>
            </dl>
            <button class="btn-secondary mt-4 w-full" @click="fixing = true">Request a correction</button>
            <p v-if="frozen" class="hint">The voter list is frozen. Changes now need the Chief Commissioner's approval.</p>
        </div>
        <div class="space-y-4">
            <div class="card card-pad">
                <h2 class="font-semibold">Voting</h2>
                <Callout v-if="hasVoted" tone="ok" class="mt-3"
                    >Your vote in this election is recorded. <Link href="/receipt" class="underline">Check a receipt</Link></Callout
                >
                <template v-else-if="canVote"
                    ><p class="text-ink-3 mt-2 text-sm">Voting is open.</p>
                    <Link href="/ballot" class="btn-primary mt-3 w-full">Go to my ballot</Link></template
                >
                <p v-else class="text-ink-3 mt-2 text-sm">
                    <template v-if="recoveryMode">Voting is closed for now while election records are reconciled. </template>
                    <template v-else>Voting is not open right now. </template>
                    Check the <Link href="/calendar" class="link">calendar</Link>.
                </p>
            </div>
            <div class="card card-pad">
                <h2 class="font-semibold">Candidacy</h2>
                <div v-if="candidacy" class="mt-2 flex items-center justify-between gap-2">
                    <p class="text-sm">{{ candidacy.position }}</p>
                    <StatusPill :tone="candidateTone[candidacy.status]" :label="candidacy.status_label" />
                </div>
                <Link href="/candidacy" class="btn-secondary mt-3 w-full">{{ candidacy ? 'Open my application' : 'File candidacy' }}</Link>
            </div>
            <div v-if="complaintWindow?.closes_at" class="card card-pad">
                <h2 class="font-semibold">Complaints and recount motions</h2>
                <p class="text-ink-3 mt-1 text-sm">
                    {{ complaintWindow.open ? `Open until ${fmtDateTime(complaintWindow.closes_at)}` : 'The 24-hour window has closed.' }}
                </p>
                <button class="btn-secondary mt-3 w-full" :disabled="!complaintWindow.open" @click="filing = true">File a complaint</button>
            </div>
        </div>
    </div>

    <div v-if="corrections.length || myCases.length" class="mt-6 grid gap-4 lg:grid-cols-2">
        <div v-if="corrections.length" class="card card-pad">
            <h2 class="font-semibold">My correction requests</h2>
            <ul class="divide-line mt-2 divide-y text-sm">
                <li v-for="c in corrections" :key="c.id" class="flex items-start justify-between gap-3 py-2.5">
                    <span
                        ><span class="block">{{ changeText(c) }}</span
                        ><span class="text-ink-3"
                            >{{ fmtDate(c.created_at) }}<template v-if="c.review_note"> · {{ c.review_note }}</template></span
                        ></span
                    >
                    <StatusPill :tone="correctionTone[c.status]" :label="correctionLabel[c.status]" />
                </li>
            </ul>
        </div>
        <div v-if="myCases.length" class="card card-pad">
            <h2 class="font-semibold">My complaints</h2>
            <ul class="divide-line mt-2 divide-y text-sm">
                <li v-for="c in myCases" :key="c.id" class="flex justify-between gap-3 py-2.5">
                    <span
                        >{{ c.subject }}<span class="text-ink-3 block">{{ fmtDate(c.filed_at) }}</span></span
                    ><StatusPill :tone="caseTone[c.status]" :label="caseLabel[c.status]" />
                </li>
            </ul>
        </div>
    </div>

    <Modal
        :open="fixing"
        title="Request a correction"
        description="ELECOM reviews every request. Attach your Certificate of Registration (COR) if you can."
        @close="fixing = false"
    >
        <form id="fix" class="space-y-4" @submit.prevent="submitFix">
            <div><label class="label" for="fn">Full name</label><input id="fn" v-model="form.full_name" class="input" maxlength="190" /></div>
            <div>
                <label class="label" for="cl">College</label
                ><select id="cl" v-model="form.college" class="input">
                    <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.name }}</option>
                </select>
            </div>
            <div class="grid grid-cols-[1fr_120px] gap-3">
                <div><label class="label" for="pr">Program</label><input id="pr" v-model="form.program" class="input" /></div>
                <div>
                    <label class="label" for="yr">Year</label
                    ><select id="yr" v-model.number="form.year_level" class="input">
                        <option v-for="y in 6" :key="y" :value="y">{{ y }}</option>
                    </select>
                </div>
            </div>
            <div>
                <label class="label" for="nt">What is wrong?</label
                ><textarea
                    id="nt"
                    v-model="form.note"
                    class="input"
                    rows="3"
                    required
                    placeholder="e.g. I shifted from BSIT to BSCS last semester."
                />
            </div>
            <div>
                <label class="label" for="ev">COR or proof (PDF, JPG, PNG)</label
                ><input
                    id="ev"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    class="block w-full text-sm"
                    @change="form.evidence = ($event.target as HTMLInputElement).files?.[0] ?? null"
                />
            </div>
            <p v-if="Object.keys(form.errors).length" class="error-text">{{ Object.values(form.errors)[0] }}</p>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="fixing = false">Cancel</button
            ><button form="fix" class="btn-primary" :disabled="form.processing">Send request</button></template
        >
    </Modal>

    <Modal :open="filing" title="File a complaint or recount motion" @close="filing = false">
        <form id="cmp" class="space-y-4" @submit.prevent="complaint.post('/complaints', { onSuccess: () => (filing = false) })">
            <div class="flex gap-2">
                <label class="chip" :class="complaint.type === 'complaint' && 'chip-active'"
                    ><input v-model="complaint.type" type="radio" value="complaint" class="sr-only" />Complaint</label
                >
                <label class="chip" :class="complaint.type === 'recount_motion' && 'chip-active'"
                    ><input v-model="complaint.type" type="radio" value="recount_motion" class="sr-only" />Recount motion</label
                >
            </div>
            <div v-if="complaint.type === 'recount_motion'">
                <label class="label" for="cp">Position</label
                ><select id="cp" v-model="complaint.position_id" class="input">
                    <option value="">Not about one position</option>
                    <option v-for="p in positions" :key="p.id" :value="p.id">{{ p.title }}</option>
                </select>
            </div>
            <div><label class="label" for="cs">Subject</label><input id="cs" v-model="complaint.subject" class="input" required /></div>
            <div>
                <label class="label" for="cd">Details</label><textarea id="cd" v-model="complaint.description" class="input" rows="4" required />
            </div>
            <p v-if="formErr(complaint)" class="error-text">{{ formErr(complaint) }}</p>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="filing = false">Cancel</button
            ><button form="cmp" class="btn-primary" :disabled="complaint.processing">File</button></template
        >
    </Modal>
</template>
