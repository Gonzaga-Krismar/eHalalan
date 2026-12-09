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
    items: { key: string; label: string; done: boolean; detail: string; href: string | null }[];
    done: number;
    total: number;
    blockedNearVoting: boolean;
    lockOwner: { full_name: string; title: string | null } | null;
    pendingUnlock: { id: string; reason: string; requested_at: string; requester_id: string; requester_name: string } | null;
    eligibleApprovers: string[];
    can: {
        manage: boolean;
        runTestBallot: boolean;
        runEmailCheck: boolean;
        requestUnlock: boolean;
        approveUnlock: boolean;
        cancelUnlock: boolean;
    };
}>();
const { can: hasPermission } = useShared();
const locked = computed(() => !!props.election.ballot_locked_at);
const todo = computed(() => props.items.filter((item) => !item.done));
const complete = computed(() => props.items.filter((item) => item.done));
const progress = computed(() => (props.total ? Math.round((props.done / props.total) * 100) : 0));
const confirmed = ref(false);
const lockForm = useForm<{ confirmed: boolean }>({ confirmed: false });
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
const runTestBallot = () => router.post('/admin/voting/readiness/test-ballot', {}, { preserveScroll: true });
const runEmailCheck = () => router.post('/admin/voting/readiness/email-check', {}, { preserveScroll: true });
</script>

<template>
    <Head title="Voting readiness" />
    <PageHeader title="Voting readiness" :crumbs="[{ label: 'Voting' }, { label: 'Readiness and ballot lock' }]">
        <template #actions>
            <Link v-if="hasPermission('voting.view')" :href="`/admin/elections/${election.id}/preview`" class="btn-secondary">
                Preview ballot
            </Link>
        </template>
    </PageHeader>

    <div v-if="blockedNearVoting" class="card card-pad mb-4 max-w-3xl border border-wait-fg/30 text-wait-fg" role="status">
        Voting is scheduled to open within 24 hours, but {{ todo.length }} readiness check(s) remain. Scheduled opening will stay blocked until all checks pass.
    </div>

    <section class="card card-pad max-w-3xl">
        <p class="text-ink-3 text-sm">{{ election.name }}</p>
        <div class="mt-4 flex items-end justify-between gap-3">
            <div>
                <h2 class="text-xl font-semibold">{{ props.done }} of {{ props.total }} checks complete</h2>
                <p class="text-ink-3 mt-1 text-sm">Voting opens only when every readiness check passes.</p>
            </div>
            <span class="num text-ink-2 text-sm">{{ progress }}%</span>
        </div>
        <div class="bg-mute-bg mt-3 h-2 overflow-hidden rounded-full" role="progressbar" :aria-valuenow="props.done" :aria-valuemin="0" :aria-valuemax="props.total">
            <div class="bg-brand-700 h-full rounded-full transition-[width]" :style="{ width: `${progress}%` }" />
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

        <div class="mt-6">
            <h3 class="font-semibold">To do <span class="text-ink-3 font-normal">· {{ todo.length }}</span></h3>
            <ul class="divide-line mt-2 divide-y">
                <li v-for="item in todo" :key="item.key" class="py-4">
                    <div class="flex items-start gap-3">
                        <span class="mt-1 grid size-5 shrink-0 place-items-center rounded-full border border-line-strong" aria-hidden="true" />
                        <div class="min-w-0 flex-1">
                            <p class="font-medium">{{ item.label }}</p>
                            <p class="text-ink-3 mt-1 text-sm">{{ item.detail }}</p>
                            <Link v-if="item.href" :href="item.href" class="text-brand-800 mt-2 inline-block text-sm font-semibold underline underline-offset-2">
                                View or fix
                            </Link>
                            <div v-if="item.key === 'ballot_locked' && can.manage && !locked" class="mt-3">
                                <label class="flex items-start gap-3 text-sm">
                                    <input v-model="confirmed" type="checkbox" class="mt-1 accent-brand-700" />
                                    <span>I reviewed the ballot preview and confirm the election setup is ready to lock.</span>
                                </label>
                                <p v-if="lockForm.errors.confirmed" class="error-text mt-2">{{ lockForm.errors.confirmed }}</p>
                                <button class="btn-primary mt-3" :disabled="!confirmed || lockForm.processing" @click="lock">Lock ballot</button>
                            </div>
                            <div v-if="item.key === 'test_ballot' && can.runTestBallot" class="mt-3">
                                <button class="btn-secondary" @click="runTestBallot">{{ item.done ? 'Run test again' : 'Run test ballot' }}</button>
                            </div>
                            <div v-if="item.key === 'email_check' && can.runEmailCheck" class="mt-3">
                                <button class="btn-secondary" @click="runEmailCheck">{{ item.done ? 'Send test again' : 'Send test email' }}</button>
                            </div>
                        </div>
                    </div>
                </li>
            </ul>
            <p v-if="!todo.length" class="text-ok-fg mt-3 text-sm font-medium">All readiness checks passed. Voting may open at its scheduled time.</p>
        </div>

        <details v-if="complete.length" class="border-line mt-5 border-t pt-4">
            <summary class="cursor-pointer font-semibold">Done <span class="text-ink-3 font-normal">· {{ complete.length }}</span></summary>
            <ul class="divide-line mt-2 divide-y">
                <li v-for="item in complete" :key="item.key" class="py-3">
                    <p class="font-medium">{{ item.label }}</p>
                    <p class="text-ink-3 mt-1 text-sm">{{ item.detail }}</p>
                    <Link v-if="item.href" :href="item.href" class="text-brand-800 mt-2 inline-block text-sm font-semibold underline underline-offset-2">View</Link>
                    <div v-if="item.key === 'test_ballot' && can.runTestBallot" class="mt-2">
                        <button class="btn-ghost btn-sm" @click="runTestBallot">Run test again</button>
                    </div>
                    <div v-if="item.key === 'email_check' && can.runEmailCheck" class="mt-2">
                        <button class="btn-ghost btn-sm" @click="runEmailCheck">Send test again</button>
                    </div>
                </li>
            </ul>
        </details>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
                <h3 class="text-lg font-semibold">{{ locked ? 'Ballot is locked' : 'Ballot is not locked' }}</h3>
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
        </dl>

        <form v-if="can.requestUnlock" class="border-line mt-5 border-t pt-5" @submit.prevent="requestUnlock">
            <label class="label" for="unlock-reason">Reason for unlocking</label>
            <textarea id="unlock-reason" v-model="unlockForm.reason" class="input min-h-24" minlength="10" maxlength="500" required />
            <p v-if="unlockForm.errors.reason" class="error-text mt-1">{{ unlockForm.errors.reason }}</p>
            <p class="text-ink-3 mt-2 text-sm">A different authorized staff member must approve this request. Unlocking requires a new ballot test before voting.</p>
            <button class="btn-secondary mt-3" :disabled="unlockForm.processing">Request unlock</button>
        </form>

        <p v-if="!can.manage && !can.requestUnlock && !pendingUnlock" class="hint mt-5">
            You can view this page, but your role cannot run readiness actions or request an unlock for this election.
        </p>
    </section>
</template>
