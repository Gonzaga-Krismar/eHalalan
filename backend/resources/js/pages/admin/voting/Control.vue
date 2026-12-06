<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { electionTone } from '@/components/ehalalan/status';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtNumber, fmtTime, toLocalInput } from '@/lib/format';
import { Head, router } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

defineOptions({ layout: AdminLayout });
const pageProps = defineProps<{
    ballots: number;
    byChannel: Record<string, number>;
    log: { id: string; action: string; reason: string; actor_label: string | null; meta: Record<string, string> | null; created_at: string }[];
    pollingPlaces: {
        code: string;
        name: string;
        place: string;
        status: 'open' | 'paused' | 'closed' | 'global_paused' | 'scheduled';
        reason: string | null;
        updated_at: string | null;
        closes_at: string;
        can_pause: boolean;
        can_resume: boolean;
        can_extend: boolean;
        can_close: boolean;
    }[];
    actions: Record<string, string>;
    critical: string[];
    recovery: { enabled: boolean; started_at: string | null };
    liveTally: { status: string; pausedReason: string | null };
    pendingLiveTally: { id: string; reason: string; requested_at: string; requester_id: string; requester_name: string } | null;
    pendingReopen: { id: string; reason: string; requested_at: string; requester_id: string; requester_name: string } | null;
    liveApprovers: string[];
    reopenApprovers: string[];
    permissions: {
        control: boolean;
        pollingPlaceControl: boolean;
        critical: boolean;
        liveTally: boolean;
        reopen: boolean;
        approveLiveTally: boolean;
        approveReopen: boolean;
        requestLiveTally: boolean;
        changeLiveTally: boolean;
    };
}>();
const { props: shared } = useShared();
const e = computed(() => shared.value.adminElection!);
const pending = ref<string | null>(null);
const selectedPlace = ref<string | null>(null);
const until = ref('');
const placeMinutes = ref(30);
const err = ref('');
const recoveryConfirmed = ref(false);
const reopenConfirmed = ref(false);
const ask = (a: string, college: string | null = null) => {
    err.value = '';
    selectedPlace.value = college;
    if (a === 'extend') until.value = toLocalInput(new Date(new Date(e.value.end_at).getTime() + 30 * 60000).toISOString());
    if (a === 'extend_place') placeMinutes.value = 30;
    pending.value = a;
};
const run = (reason: string) => {
    const action = pending.value;
    const routes: Record<string, string> = {
        recovery: '/admin/voting/control/recovery',
        request_reopen: '/admin/voting/control/reopen',
        request_live_tally: '/admin/voting/control/live-tally',
        pause_live_tally: '/admin/voting/control/live-tally/state',
        resume_live_tally: '/admin/voting/control/live-tally/state',
        off_live_tally: '/admin/voting/control/live-tally/state',
        pause_place: '/admin/voting/control/place',
        resume_place: '/admin/voting/control/place',
        extend_place: '/admin/voting/control/place',
        close_place: '/admin/voting/control/place',
    };
    const body: { reason: string; confirmed?: boolean; action?: string; until?: string; college?: string; minutes?: number } = { reason };
    if (action === 'request_reopen') body.confirmed = reopenConfirmed.value;
    if (action === 'recovery') body.confirmed = recoveryConfirmed.value;
    if (action === 'pause_live_tally') body.action = 'pause';
    if (action === 'resume_live_tally') body.action = 'resume';
    if (action === 'off_live_tally') body.action = 'off';
    if (action && action.endsWith('_place')) {
        if (!selectedPlace.value) return;
        body.action = action;
        body.college = selectedPlace.value;
        if (action === 'extend_place') body.minutes = placeMinutes.value;
    }
    if (action && !routes[action]) {
        body.action = action;
        if (action === 'extend') body.until = until.value;
    }
    if (!action) return;
    router.post(routes[action] ?? '/admin/voting/control', body, {
        preserveScroll: true,
        onSuccess: () => {
            pending.value = null;
            selectedPlace.value = null;
            recoveryConfirmed.value = false;
            reopenConfirmed.value = false;
        },
        onError: (errors) => (err.value = Object.values(errors)[0] as string),
    });
};
const titles: Record<string, string> = {
    open: 'Open voting now?',
    pause_onsite: 'Pause on-site voting?',
    resume_onsite: 'Resume on-site voting?',
    pause_online: 'Pause online voting?',
    resume_online: 'Resume online voting?',
    suspend_all: 'Suspend all voting?',
    resume_all: 'Resume all voting?',
    extend: 'Extend closing time',
    close: 'Close voting now?',
    recovery: 'Start recovery mode?',
    request_reopen: 'Request reopen after recovery?',
    request_live_tally: 'Request live tally?',
    pause_live_tally: 'Pause live tally?',
    resume_live_tally: 'Resume live tally?',
    off_live_tally: 'Switch off live tally?',
    pause_place: 'Pause on-site voting at this place?',
    resume_place: 'Resume on-site voting at this place?',
    extend_place: 'Extend this place’s closing time?',
    close_place: 'Close this polling place early?',
};
const confirmLabels: Record<string, string> = {
    recovery: 'Start recovery',
    request_reopen: 'Start reopening',
    request_live_tally: 'Request approval',
    pause_live_tally: 'Pause live tally',
    resume_live_tally: 'Resume live tally',
    off_live_tally: 'Switch off',
    pause_place: 'Pause this place',
    resume_place: 'Resume this place',
    extend_place: 'Extend place',
    close_place: 'Close this place',
};
const placeTones = { open: 'ok', paused: 'warn', closed: 'mute', global_paused: 'warn', scheduled: 'info' } as const;
const placeLabels = { open: 'Open', paused: 'Paused here', closed: 'Closed', global_paused: 'All on-site voting paused', scheduled: 'Not open' } as const;
const isOpen = computed(() => e.value.status === 'open');
const isPaused = computed(() => e.value.status === 'paused');
const notClosed = computed(() => ['draft', 'open', 'paused'].includes(e.value.status));
let t: ReturnType<typeof setInterval>;
onMounted(() => (t = setInterval(() => router.reload({ only: ['ballots', 'byChannel', 'log', 'pollingPlaces', 'adminElection', 'recovery', 'liveTally', 'pendingLiveTally', 'pendingReopen', 'liveApprovers', 'reopenApprovers', 'permissions'] }), 15000)));
onBeforeUnmount(() => clearInterval(t));
</script>

<template>
    <Head title="Voting control" />
    <PageHeader :title="`Voting control · ${e.name}`" :crumbs="[{ label: 'Voting' }, { label: 'Voting control' }]" />
    <div class="grid gap-4 lg:grid-cols-2">
        <div class="card card-pad">
            <h2 class="text-ink-2 text-sm font-semibold">Status</h2>
            <StatusPill class="mt-3" :tone="electionTone[e.status]" :label="e.status_label" size="md" />
            <p class="num mt-3 text-[32px] leading-tight font-semibold" aria-live="polite">{{ fmtNumber(ballots) }} ballots</p>
            <p class="text-ink-3">
                {{ fmtDate(e.start_at, { weekday: 'short', month: 'short', day: 'numeric' }) }} · {{ fmtTime(e.start_at) }} – {{ fmtTime(e.end_at) }}
            </p>
        </div>
        <div class="card card-pad">
            <h2 class="text-ink-2 text-sm font-semibold">Channels</h2>
            <div class="divide-line mt-2 divide-y">
                <div class="flex items-center justify-between py-3">
                    <span
                        >Online <span class="num text-ink-3 text-sm">· {{ fmtNumber(byChannel.online ?? 0) }} voted</span></span
                    >
                    <StatusPill :tone="e.online_open ? 'ok' : 'mute'" :label="e.online_open ? 'Open' : e.online_enabled ? 'Closed' : 'Paused'" />
                </div>
                <div class="flex items-center justify-between py-3">
                    <span
                        >On-site <span class="num text-ink-3 text-sm">· {{ fmtNumber(byChannel.onsite ?? 0) }} voted</span></span
                    >
                    <StatusPill
                        :tone="e.onsite_open ? 'ok' : 'mute'"
                        :label="e.onsite_open ? `Open until ${fmtTime(e.onsite_end_at ?? e.end_at)}` : e.onsite_enabled ? 'Closed' : 'Paused'"
                    />
                </div>
            </div>
        </div>
    </div>

    <section class="card card-pad mt-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
            <div>
                <h2 class="font-semibold">On-site by polling place</h2>
                <p class="text-ink-3 mt-1 text-sm">Pausing or closing one place does not affect other colleges or online voting.</p>
            </div>
            <p v-if="!pageProps.permissions.pollingPlaceControl" class="hint">Polling-place management permission is required to change these settings.</p>
        </div>
        <div v-if="pollingPlaces.length" class="table-wrap mt-4">
            <table class="table">
                <thead>
                    <tr><th>Place</th><th>Status</th><th>Last change</th><th>Closes</th><th /></tr>
                </thead>
                <tbody>
                    <tr v-for="place in pollingPlaces" :key="place.code">
                        <td><p class="font-medium">{{ place.place }}</p><p class="text-ink-3 text-xs">{{ place.name }} · {{ place.code }}</p></td>
                        <td><StatusPill :tone="placeTones[place.status]" :label="placeLabels[place.status]" /></td>
                        <td><span v-if="place.reason">{{ place.reason }}</span><span v-else class="text-ink-3">No local changes</span></td>
                        <td class="num">{{ fmtDate(place.closes_at) }} · {{ fmtTime(place.closes_at) }}</td>
                        <td class="text-right">
                            <div class="flex flex-wrap justify-end gap-1">
                                <button v-if="pageProps.permissions.pollingPlaceControl && place.can_pause" class="btn-ghost btn-sm" @click="ask('pause_place', place.code)">Pause</button>
                                <button v-if="pageProps.permissions.pollingPlaceControl && place.can_resume" class="btn-ghost btn-sm" @click="ask('resume_place', place.code)">Resume</button>
                                <button v-if="pageProps.permissions.pollingPlaceControl && place.can_extend" class="btn-ghost btn-sm" @click="ask('extend_place', place.code)">Extend</button>
                                <button v-if="pageProps.permissions.pollingPlaceControl && place.can_close" class="btn-ghost btn-sm text-bad-fg" @click="ask('close_place', place.code)">Close early</button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p v-else class="text-ink-3 mt-4 text-sm">No polling places are configured for this election.</p>
    </section>

    <section v-if="pageProps.recovery.enabled" class="card card-pad mt-4 border border-warn-fg/30" role="status">
        <h2 class="text-warn-fg text-lg font-semibold">Recovery mode</h2>
        <p class="text-ink-2 mt-2 text-sm">Voting, on-site codes, and live tally are suspended. Reopening requires an operator's reconciliation confirmation and a different authorized controller's approval.</p>
        <p v-if="pageProps.recovery.started_at" class="text-ink-3 mt-2 text-sm">Started {{ fmtDate(pageProps.recovery.started_at) }} · {{ fmtTime(pageProps.recovery.started_at) }}</p>
        <div v-if="pageProps.pendingReopen" class="border-line mt-4 rounded-xl border p-4">
            <p class="font-semibold">Reopen request awaiting approval</p>
            <p class="text-ink-2 mt-2 text-sm">{{ pageProps.pendingReopen.requester_name }} · {{ fmtDate(pageProps.pendingReopen.requested_at) }} {{ fmtTime(pageProps.pendingReopen.requested_at) }}</p>
            <p class="mt-2 text-sm">{{ pageProps.pendingReopen.reason }}</p>
            <p v-if="pageProps.reopenApprovers.length" class="text-ink-3 mt-2 text-sm">Eligible approver(s): {{ pageProps.reopenApprovers.join('; ') }}</p>
            <p v-else class="text-warn-fg mt-2 text-sm">No other authorized controller is available to approve this request.</p>
            <div class="mt-3 flex flex-wrap gap-2">
                <button v-if="pageProps.permissions.approveReopen" class="btn-primary" @click="router.post('/admin/voting/control/reopen/approve', {}, { preserveScroll: true })">Approve reopen</button>
                <button v-if="pageProps.permissions.reopen" class="btn-secondary" @click="router.post('/admin/voting/control/reopen/cancel', {}, { preserveScroll: true })">Cancel request</button>
            </div>
        </div>
        <button v-else-if="pageProps.permissions.reopen" class="btn-primary mt-4" @click="ask('request_reopen')">Request to reopen voting</button>
        <p v-if="!pageProps.permissions.reopen" class="hint mt-3">Reopening requires Voting · Approve and Control voting permissions.</p>
    </section>

    <section v-else-if="pageProps.permissions.critical" class="card card-pad mt-4">
        <h2 class="font-semibold">Recovery mode</h2>
        <p class="text-ink-3 mt-1 text-sm">Use after restoring election data. All voting channels will close until a different controller approves reopening.</p>
        <button class="btn-secondary mt-3" @click="ask('recovery')">Start recovery mode</button>
    </section>

    <section v-if="!pageProps.recovery.enabled" class="card card-pad mt-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
                <h2 class="font-semibold">Live tally</h2>
                <p class="text-ink-3 mt-1 text-sm">Off by default. When enabled, the public sees shuffled labels only, never candidate names.</p>
            </div>
            <span class="rounded-full bg-mute-bg px-3 py-1 text-sm font-semibold">{{ pageProps.liveTally.status }}</span>
        </div>
        <p v-if="pageProps.liveTally.status === 'paused'" class="text-ink-3 mt-2 text-sm">Paused: {{ pageProps.liveTally.pausedReason }}</p>
        <div v-if="pageProps.pendingLiveTally" class="border-line mt-4 rounded-xl border p-4">
            <p class="font-semibold">Live tally request awaiting approval</p>
            <p class="text-ink-2 mt-2 text-sm">{{ pageProps.pendingLiveTally.requester_name }} · {{ fmtDate(pageProps.pendingLiveTally.requested_at) }} {{ fmtTime(pageProps.pendingLiveTally.requested_at) }}</p>
            <p class="mt-2 text-sm">{{ pageProps.pendingLiveTally.reason }}</p>
            <p v-if="pageProps.liveApprovers.length" class="text-ink-3 mt-2 text-sm">Eligible approver(s): {{ pageProps.liveApprovers.join('; ') }}</p>
            <p v-else class="text-warn-fg mt-2 text-sm">No different authorized approver is available.</p>
            <div class="mt-3 flex flex-wrap gap-2">
                <button v-if="pageProps.permissions.approveLiveTally" class="btn-primary" @click="router.post('/admin/voting/control/live-tally/approve', {}, { preserveScroll: true })">Approve request</button>
                <button v-if="pageProps.permissions.liveTally" class="btn-secondary" @click="router.post('/admin/voting/control/live-tally/cancel', {}, { preserveScroll: true })">Cancel request</button>
            </div>
        </div>
        <div v-else-if="pageProps.liveTally.status === 'off' && pageProps.permissions.requestLiveTally" class="mt-4">
            <button class="btn-secondary" @click="ask('request_live_tally')">Request to turn on</button>
        </div>
        <div v-else-if="['on', 'paused'].includes(pageProps.liveTally.status) && pageProps.permissions.changeLiveTally" class="mt-4 flex flex-wrap gap-2">
            <button v-if="pageProps.liveTally.status === 'on'" class="btn-secondary" @click="ask('pause_live_tally')">Pause</button>
            <button v-else-if="e.status === 'open'" class="btn-secondary" @click="ask('resume_live_tally')">Resume</button>
            <p v-else class="text-ink-3 text-sm">Resume after all voting has resumed.</p>
            <button class="btn-secondary text-bad-fg" @click="ask('off_live_tally')">Switch off</button>
        </div>
        <p v-if="!pageProps.permissions.liveTally" class="hint mt-3">Live tally actions require the Publish permission.</p>
    </section>

    <p v-if="!pageProps.permissions.control" class="hint mt-4">This is view-only. Window controls require Control voting permission.</p>
    <div v-if="pageProps.permissions.control && !pageProps.recovery.enabled" class="mt-4 flex flex-wrap gap-2">
        <button v-if="e.status === 'draft'" class="btn-primary" @click="ask('open')">Open voting now</button>
        <template v-if="notClosed">
            <button v-if="e.onsite_enabled" class="btn-secondary" @click="ask('pause_onsite')">Pause on-site voting</button>
            <button v-else class="btn-secondary" @click="ask('resume_onsite')">Resume on-site voting</button>
            <button v-if="e.online_enabled" class="btn-secondary" @click="ask('pause_online')">Pause online voting</button>
            <button v-else class="btn-secondary" @click="ask('resume_online')">Resume online voting</button>
            <button
                v-if="isOpen && pageProps.permissions.critical"
                class="btn-secondary text-bad-fg"
                @click="ask('suspend_all')"
            >
                Suspend all voting
            </button>
            <button v-if="isPaused" class="btn-secondary" @click="ask('resume_all')">Resume all voting</button>
            <button class="btn-primary" @click="ask('extend')">Extend closing time</button>
            <button
                v-if="(isOpen || isPaused) && pageProps.permissions.critical"
                class="btn-secondary text-bad-fg sm:ml-auto"
                @click="ask('close')"
            >
                Close voting
            </button>
        </template>
    </div>
    <p v-if="pageProps.permissions.control && !pageProps.permissions.critical && !pageProps.recovery.enabled" class="hint">Suspend and Close need the Chief Commissioner.</p>

    <section class="card card-pad mt-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="font-semibold">Log</h2>
            <p class="text-ink-3 text-sm">Newest first · every action needs a reason</p>
        </div>
        <ol class="mt-4">
            <li v-for="(l, i) in log" :key="l.id" class="grid grid-cols-[56px_18px_1fr] gap-3">
                <span class="num text-ink-3 pt-0.5 text-sm">{{ fmtTime(l.created_at) }}</span>
                <span class="flex flex-col items-center" aria-hidden="true"
                    ><span
                        class="mt-1.5 size-3 rounded-full border-2"
                        :class="
                            ['pause_onsite', 'pause_online', 'suspend_all', 'close'].includes(l.action) ? 'border-bad-dot' : 'border-line-strong'
                        " /><span v-if="i < log.length - 1" class="bg-line-strong w-px flex-1"
                /></span>
                <div class="pb-5">
                    <p class="text-ink font-medium">
                        {{ actions[l.action] }}<template v-if="l.action === 'extend' && l.meta?.to"> to {{ fmtTime(l.meta.to) }}</template>
                    </p>
                    <p class="text-ink-3 text-sm">{{ l.reason }} · {{ l.actor_label }}</p>
                </div>
            </li>
        </ol>
        <p v-if="!log.length" class="text-ink-3 text-sm">No actions yet.</p>
    </section>

    <ReasonDialog
        :open="!!pending"
        :title="pending ? titles[pending] : ''"
        :confirm-label="pending ? confirmLabels[pending] ?? actions[pending] : ''"
        :danger="pending ? critical.includes(pending) || pending === 'close_place' : false"
        :error="err"
        @close="pending = null"
        @confirm="run"
    >
        <div v-if="pending === 'extend'">
            <label class="label" for="until">New closing time</label>
            <input id="until" v-model="until" type="datetime-local" class="input" required />
        </div>
        <div v-if="pending === 'extend_place'">
            <label class="label" for="place-minutes">Add minutes to this polling place</label>
            <input id="place-minutes" v-model.number="placeMinutes" type="number" min="5" max="120" class="input" required />
            <p class="hint">Choose 5 to 120 minutes. This will not extend other polling places or online voting.</p>
        </div>
        <div v-if="pending === 'recovery'">
            <p class="text-ink-2 text-sm">Confirm that election data was restored and voting must remain closed while records are reconciled.</p>
            <label class="mt-3 flex items-start gap-2 text-sm">
                <input v-model="recoveryConfirmed" type="checkbox" class="mt-1 accent-brand-700" />
                <span>I confirm this election is in a recovery situation.</span>
            </label>
        </div>
        <div v-if="pending === 'request_reopen'">
            <p class="text-ink-2 text-sm">Confirm reconciliation is complete. A different authorized controller must approve before voting resumes.</p>
            <label class="mt-3 flex items-start gap-2 text-sm">
                <input v-model="reopenConfirmed" type="checkbox" class="mt-1 accent-brand-700" />
                <span>I confirm reconciliation is complete and voting can safely resume.</span>
            </label>
        </div>
        <p v-if="pending?.includes('live_tally')" class="text-ink-2 text-sm">Public counts remain unofficial. No candidate name-to-label mapping is shown to staff.</p>
        <p v-if="pending === 'close'" class="text-ink-2 text-sm">Every channel closes now. Candidate totals become available for the canvass.</p>
        <p v-if="pending === 'close_place'" class="text-ink-2 text-sm">Only this polling place closes. A locally closed place cannot be reopened; other colleges and online voting are unaffected.</p>
    </ReasonDialog>
</template>
