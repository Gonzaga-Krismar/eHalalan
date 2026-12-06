<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtTime } from '@/lib/format';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
const props = defineProps<{
    election: { id: string; name: string; status: string; start_at: string; ballot_locked_at: string | null };
    lockOwner: { full_name: string; title: string | null } | null;
    pendingUnlock: { id: string; reason: string; requested_at: string; requester_id: string; requester_name: string } | null;
    eligibleApprovers: string[];
    can: { manage: boolean; requestUnlock: boolean; approveUnlock: boolean; cancelUnlock: boolean };
}>();
const { can } = useShared();
const locked = computed(() => !!props.election.ballot_locked_at);
const confirmed = ref(false);
const lockForm = useForm({ confirmed: false });
const unlockForm = useForm({ reason: '' });
const lock = () => {
    lockForm.confirmed = true;
    lockForm.post('/admin/voting/readiness/lock', { preserveScroll: true, onSuccess: () => (confirmed.value = false) });
};
const requestUnlock = () =>
    unlockForm.post('/admin/voting/readiness/unlock', {
        preserveScroll: true,
        onSuccess: () => unlockForm.reset(),
    });
</script>

<template>
    <Head title="Voting readiness" />
    <PageHeader title="Voting readiness" :crumbs="[{ label: 'Voting' }, { label: 'Readiness and ballot lock' }]">
        <template #actions>
            <Link v-if="can('voting.view')" :href="`/admin/elections/${election.id}/preview`" class="btn-secondary">
                Preview ballot
            </Link>
        </template>
    </PageHeader>

    <section class="card card-pad max-w-3xl">
        <p class="text-ink-3 text-sm">{{ election.name }}</p>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
                <h2 class="text-xl font-semibold">{{ locked ? 'Ballot is locked' : 'Ballot is not locked' }}</h2>
                <p class="text-ink-2 mt-1 text-sm">
                    {{ locked ? 'Election positions and candidacy changes are restricted until an authorized two-person unlock.' : 'Lock after reviewing the final ballot before voting opens.' }}
                </p>
            </div>
            <span class="rounded-full px-3 py-1 text-sm font-semibold" :class="locked ? 'bg-ok-bg text-ok-fg' : 'bg-wait-bg text-wait-fg'">
                {{ locked ? 'Locked' : 'Unlocked' }}
            </span>
        </div>

        <dl class="divide-line mt-5 divide-y text-sm">
            <div class="flex flex-wrap justify-between gap-2 py-3">
                <dt class="text-ink-3">Voting opens</dt>
                <dd>{{ fmtDate(election.start_at) }} · {{ fmtTime(election.start_at) }}</dd>
            </div>
            <div v-if="locked" class="flex flex-wrap justify-between gap-2 py-3">
                <dt class="text-ink-3">Locked at</dt>
                <dd>{{ fmtDate(election.ballot_locked_at!) }} · {{ fmtTime(election.ballot_locked_at!) }} by {{ lockOwner?.full_name ?? 'authorized staff' }}</dd>
            </div>
            <div class="flex flex-wrap justify-between gap-2 py-3">
                <dt class="text-ink-3">Voter list</dt>
                <dd>Import and correction approvals are blocked while the ballot is locked.</dd>
            </div>
        </dl>

        <div v-if="can.manage && !locked" class="border-line mt-5 border-t pt-5">
            <label class="flex items-start gap-3 text-sm">
                <input v-model="confirmed" type="checkbox" class="mt-1 accent-brand-700" />
                <span>I reviewed the ballot preview and confirm the election setup is ready to lock.</span>
            </label>
            <p v-if="lockForm.errors.confirmed" class="error-text mt-2">{{ lockForm.errors.confirmed }}</p>
            <button class="btn-primary mt-4" :disabled="!confirmed || lockForm.processing" @click="lock">Lock ballot</button>
        </div>

        <div v-if="pendingUnlock" class="border-line mt-5 rounded-xl border p-4">
            <p class="font-semibold">Unlock request awaiting a second person</p>
            <p class="text-ink-2 mt-2 text-sm">{{ pendingUnlock.requester_name }} · {{ fmtDate(pendingUnlock.requested_at) }} {{ fmtTime(pendingUnlock.requested_at) }}</p>
            <p class="mt-2 text-sm">{{ pendingUnlock.reason }}</p>
            <p v-if="eligibleApprovers.length" class="text-ink-3 mt-3 text-sm">Eligible approver(s): {{ eligibleApprovers.join('; ') }}</p>
            <p v-else class="text-wait-fg mt-3 text-sm">No other authorized approver is currently available.</p>
            <div class="mt-4 flex flex-wrap gap-2">
                <button v-if="can.approveUnlock" class="btn-primary" @click="router.post('/admin/voting/readiness/approve-unlock', {}, { preserveScroll: true })">
                    Approve unlock
                </button>
                <button v-if="can.cancelUnlock" class="btn-secondary" @click="router.post('/admin/voting/readiness/cancel-unlock', {}, { preserveScroll: true })">
                    Cancel request
                </button>
            </div>
        </div>

        <form v-if="can.requestUnlock" class="border-line mt-5 border-t pt-5" @submit.prevent="requestUnlock">
            <label class="label" for="unlock-reason">Reason for unlocking</label>
            <textarea id="unlock-reason" v-model="unlockForm.reason" class="input min-h-24" minlength="10" maxlength="500" required />
            <p v-if="unlockForm.errors.reason" class="error-text mt-1">{{ unlockForm.errors.reason }}</p>
            <p class="text-ink-3 mt-2 text-sm">A different authorized staff member must approve this request. Unlocking requires a new ballot test before voting.</p>
            <button class="btn-secondary mt-3" :disabled="unlockForm.processing">Request unlock</button>
        </form>

        <p v-if="!can.manage && !can.requestUnlock && !pendingUnlock" class="hint mt-5">
            You can view this page, but your role cannot lock or request an unlock for this election.
        </p>
    </section>
</template>
