<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { activationLabel, activationTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { Head, router } from '@inertiajs/vue3';
import { IdCard, Search } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type V = {
    student_id: string;
    full_name: string;
    college: string;
    program: string;
    year_level: number;
    enrollment_status: string;
    email: string | null;
    status: string;
    eligible: boolean;
    verified_at: string | null;
};
const props = defineProps<{ items: V[]; q: string; college: string | null; waiting: number; activated: number }>();
const q = ref(props.q);
const selectedId = ref<string | null>(props.items.length === 1 ? props.items[0].student_id : null);
const sel = computed(() => props.items.find((v) => v.student_id === selectedId.value) ?? null);
const checked = ref(false);
const rejecting = ref(false);
const search = () => router.get('/admin/registry/activations', { q: q.value || undefined }, { preserveState: true });
const pick = (id: string) => {
    selectedId.value = id;
    checked.value = false;
};
const approve = () =>
    router.post(
        `/admin/voters/${sel.value!.student_id}/approve`,
        { id_checked: checked.value },
        { preserveScroll: true, onSuccess: () => (checked.value = false) },
    );
const reject = (reason: string) =>
    router.post(`/admin/voters/${sel.value!.student_id}/reject`, { reason }, { onSuccess: () => (rejecting.value = false) });
</script>

<template>
    <Head title="Activation approvals" />
    <PageHeader
        title="Activation approvals"
        :description="college ? `Scoped to ${college}.` : undefined"
        :crumbs="[{ label: 'Voter Registry' }, { label: 'Activation approvals' }]"
    >
        <template #chip
            ><StatusPill tone="warn" :label="`${fmtNumber(waiting)} waiting`" /><StatusPill tone="ok" :label="`${fmtNumber(activated)} active`"
        /></template>
    </PageHeader>
    <form class="mb-4 flex max-w-xl gap-2" @submit.prevent="search">
        <div class="relative flex-1">
            <Search class="text-ink-3 absolute top-3.5 left-3 size-4" /><input
                v-model="q"
                class="input mono pl-9 uppercase"
                placeholder="Search student ID or name"
                aria-label="Search student"
            />
        </div>
        <button class="btn-secondary">Search</button>
    </form>
    <div class="grid gap-5 xl:grid-cols-[1fr_420px]">
        <div class="table-wrap self-start">
            <table class="table">
                <thead>
                    <tr>
                        <th>Student</th>
                        <th>College</th>
                        <th>Email</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="v in items"
                        :key="v.student_id"
                        class="row-link"
                        :class="selectedId === v.student_id && 'row-selected'"
                        tabindex="0"
                        @click="pick(v.student_id)"
                        @keydown.enter="pick(v.student_id)"
                    >
                        <td>
                            <p class="text-ink font-medium">{{ v.full_name }}</p>
                            <p class="mono text-ink-3 text-[12px]">{{ v.student_id }}</p>
                        </td>
                        <td>{{ v.college }}</td>
                        <td class="text-[13px]">{{ v.email ?? '—' }}</td>
                        <td><StatusPill :tone="activationTone[v.status]" :label="activationLabel[v.status]" /></td>
                    </tr>
                </tbody>
            </table>
            <EmptyState
                v-if="!items.length"
                title="Nobody is waiting"
                text="Students who verified their email appear here. Search to find anyone else."
            />
        </div>
        <aside v-if="sel" class="card card-pad self-start xl:sticky xl:top-20">
            <p class="eyebrow">Compare with the CMU ID in front of you</p>
            <h2 class="mt-2 text-lg font-semibold">{{ sel.full_name }}</h2>
            <dl class="divide-line mt-3 divide-y text-sm">
                <div class="flex justify-between py-2">
                    <dt class="text-ink-3">Student ID</dt>
                    <dd class="mono font-medium">{{ sel.student_id }}</dd>
                </div>
                <div class="flex justify-between py-2">
                    <dt class="text-ink-3">College · program</dt>
                    <dd class="text-right">{{ sel.college }} · {{ sel.program }}</dd>
                </div>
                <div class="flex justify-between py-2">
                    <dt class="text-ink-3">Year level</dt>
                    <dd>{{ sel.year_level }}</dd>
                </div>
                <div class="flex justify-between py-2">
                    <dt class="text-ink-3">Enrollment</dt>
                    <dd><StatusPill :tone="sel.eligible ? 'ok' : 'bad'" :label="sel.eligible ? 'Eligible' : sel.enrollment_status" /></dd>
                </div>
                <div class="flex justify-between py-2">
                    <dt class="text-ink-3">Email verified</dt>
                    <dd>{{ fmtDateTime(sel.verified_at) }}</dd>
                </div>
            </dl>
            <template v-if="sel.status === 'awaiting_approval'">
                <label class="border-line mt-4 flex items-start gap-3 rounded-xl border p-3">
                    <input v-model="checked" type="checkbox" class="accent-brand-700 mt-0.5 size-5" />
                    <span class="text-sm"
                        ><b class="text-ink flex items-center gap-1.5"><IdCard class="size-4" />CMU ID checked in person</b>The photo and details
                        match. Do not photograph or keep the ID.</span
                    >
                </label>
                <div class="mt-4 grid grid-cols-[1fr_auto] gap-2">
                    <button class="btn-primary" :disabled="!checked" @click="approve">Approve activation</button>
                    <button class="btn-secondary text-bad-fg" @click="rejecting = true">Reject</button>
                </div>
            </template>
            <p v-else class="text-ink-3 mt-4 text-sm">{{ activationLabel[sel.status] }}. Nothing to approve.</p>
        </aside>
    </div>
    <ReasonDialog
        :open="rejecting"
        title="Reject this activation?"
        description="The student can verify again and come back."
        confirm-label="Reject"
        danger
        @close="rejecting = false"
        @confirm="reject"
    />
</template>
