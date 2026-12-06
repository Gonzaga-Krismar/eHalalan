<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import StepIndicator from '@/components/ehalalan/StepIndicator.vue';
import { codeTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtTime } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';
import { Search } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

defineOptions({ layout: AdminLayout });
type Student = {
    student_id: string;
    full_name?: string;
    college?: string;
    college_name?: string;
    program?: string;
    year_level?: number;
    eligible?: boolean;
    has_voted?: boolean;
    activated?: boolean;
    error?: string;
    status?: number;
};
const props = defineProps<{
    student: Student | null;
    query: string | null;
    open: boolean;
    recoveryMode: boolean;
    pollingPlace: string;
    issued: { code: string; student_id: string; expires_at: string } | null;
    codes: { id: string; time: string; student_id: string; masked: string; status: string }[];
}>();
const q = ref(props.query ?? '');
const idChecked = ref(!!props.student);
const search = () => router.get('/admin/polling', { student_id: q.value.trim() || undefined }, { preserveState: false });
const step = computed(() => (!idChecked.value ? 0 : !props.student || props.student.error ? 1 : 2));
const issue = () => router.post('/polling/codes', { student_id: props.student!.student_id }, { preserveScroll: true });
const cancel = (id: string) => router.post(`/admin/polling/codes/${id}/cancel`, {}, { preserveScroll: true });
const lockScreen = () => router.post('/admin/polling/pin/lock');
const mismatchOpen = ref(false);
const mismatch = useForm({ student_id: props.student?.student_id ?? '', details: '' });
const showCode = ref(false);
watch(
    () => props.issued?.code,
    (c) => c && (showCode.value = true),
    { immediate: true },
);
const label: Record<string, string> = { waiting: 'Waiting', used: 'Used', expired: 'Expired', cancelled: 'Cancelled' };
const ord = (n?: number) => (n ? `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'} year` : '');

// Keep the "Codes issued today" list fresh while the desk is open.
let t: ReturnType<typeof setInterval>;
onMounted(() => (t = setInterval(() => router.reload({ only: ['codes'] }), 20000)));
onBeforeUnmount(() => clearInterval(t));
</script>

<template>
    <Head title="On-site check-in" />
    <PageHeader :title="`On-site check-in · ${pollingPlace}`" :crumbs="[{ label: 'Voting' }, { label: 'On-site check-in' }]">
        <template #chip><StatusPill :tone="recoveryMode ? 'warn' : open ? 'ok' : 'mute'" :label="recoveryMode ? 'Recovery mode' : open ? 'On-site voting open' : 'On-site voting closed'" /></template>
        <template #actions><button class="btn-secondary" @click="lockScreen">Lock screen</button></template>
    </PageHeader>
    <div class="max-w-4xl">
        <Callout v-if="recoveryMode" class="mb-4" tone="warn">Recovery mode is active. No on-site codes can be issued until a different authorized controller approves reopening.</Callout>
        <StepIndicator :steps="['Check ID', 'Find student', 'Issue code']" :current="step" class="mb-5" />
        <label v-if="!idChecked" class="card mb-4 flex items-center gap-3 p-4 text-[15px]"
            ><input v-model="idChecked" type="checkbox" class="accent-brand-700 size-5" />I checked the student's CMU ID in person.</label
        >
        <form class="flex gap-2" @submit.prevent="search">
            <div class="flex-1">
                <label class="label" for="sid">Student ID</label
                ><input
                    id="sid"
                    v-model="q"
                    class="input mono h-12 text-lg uppercase"
                    :disabled="!idChecked"
                    placeholder="2024-00123"
                    autocomplete="off"
                />
            </div>
            <button class="btn-secondary mt-[26px] h-12 px-5" :disabled="!idChecked || !q"><Search class="size-4" />Search</button>
        </form>

        <div v-if="student" class="card card-pad mt-4 sm:p-6">
            <Callout
                v-if="student.error"
                :tone="student.status === 404 ? 'bad' : 'warn'"
                :title="student.status === 404 ? 'Not eligible' : 'Cannot issue here'"
                >{{ student.error }}</Callout
            >
            <template v-else>
                <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 class="text-2xl font-semibold">{{ student.full_name }}</h2>
                        <p class="text-ink-2">
                            {{ student.college_name ?? student.college }} · {{ student.program }} · {{ ord(student.year_level) }}
                        </p>
                        <p class="mono text-ink-3">{{ student.student_id }}</p>
                    </div>
                    <div class="flex gap-2">
                        <StatusPill tone="ok" label="Eligible" /><StatusPill
                            :tone="student.has_voted ? 'bad' : 'mute'"
                            :label="student.has_voted ? 'Already voted' : 'Has not voted'"
                        />
                    </div>
                </div>
                <div class="mt-5 flex flex-wrap gap-2">
                    <button class="btn-primary h-12 px-5" :disabled="student.has_voted || !open" @click="issue">Issue on-site code</button>
                    <button
                        class="btn-secondary h-12 px-5"
                        @click="
                            mismatch.student_id = student.student_id;
                            mismatchOpen = true;
                        "
                    >
                        Report a mismatch
                    </button>
                </div>
                <p v-if="!student.activated" class="hint">This student has no online account. That is fine for on-site voting.</p>
            </template>
        </div>

        <h2 class="text-ink-2 mt-8 mb-2 font-semibold">Codes issued today</h2>
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th>Time</th>
                        <th>Student ID</th>
                        <th>Code</th>
                        <th>Status</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="c in codes" :key="c.id">
                        <td class="num">{{ fmtTime(c.time) }}</td>
                        <td class="mono text-ink font-medium">{{ c.student_id }}</td>
                        <td class="mono tracking-widest">{{ c.masked }}</td>
                        <td><StatusPill :tone="codeTone[c.status]" :label="label[c.status]" /></td>
                        <td class="text-right">
                            <button v-if="c.status === 'waiting'" class="btn-ghost btn-sm text-bad-fg" @click="cancel(c.id)">Cancel</button>
                        </td>
                    </tr>
                </tbody>
            </table>
            <EmptyState v-if="!codes.length" title="No codes issued today" />
        </div>
    </div>

    <Modal
        :open="showCode && !!issued"
        title="On-site code"
        description="Show this once to the student. It works once and expires in 5 minutes."
        @close="showCode = false"
    >
        <div v-if="issued" class="py-4 text-center">
            <p class="mono text-[56px] leading-none font-semibold tracking-[0.25em]">{{ issued.code }}</p>
            <p class="mono text-ink-3 mt-3">for {{ issued.student_id }} · expires {{ fmtTime(issued.expires_at) }}</p>
            <p class="text-ink-3 mt-4 text-sm">The code is not stored and cannot be shown again. Cancel it if the student leaves.</p>
        </div>
        <template #footer><button class="btn-primary" @click="lockScreen">Done, lock screen</button></template>
    </Modal>

    <Modal
        :open="mismatchOpen"
        title="Report a mismatch"
        description="Creates an incident for ELECOM. Do not record the ID card itself."
        @close="mismatchOpen = false"
    >
        <form id="mm" class="space-y-3" @submit.prevent="mismatch.post('/admin/polling/mismatch', { onSuccess: () => (mismatchOpen = false) })">
            <p class="mono text-sm">{{ mismatch.student_id }}</p>
            <div>
                <label class="label" for="md">What does not match?</label
                ><textarea id="md" v-model="mismatch.details" class="input" rows="3" required placeholder="e.g. ID shows CAS, list says CISC" />
            </div>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="mismatchOpen = false">Cancel</button
            ><button form="mm" class="btn-primary" :disabled="mismatch.processing">Report</button></template
        >
    </Modal>
</template>
