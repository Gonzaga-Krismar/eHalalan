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
const props = defineProps<{
    ballots: number;
    byChannel: Record<string, number>;
    log: { id: string; action: string; reason: string; actor_label: string | null; meta: Record<string, string> | null; created_at: string }[];
    actions: Record<string, string>;
    critical: string[];
}>();
const { props: shared, can } = useShared();
const e = computed(() => shared.value.adminElection!);
const pending = ref<string | null>(null);
const until = ref('');
const err = ref('');
const ask = (a: string) => {
    err.value = '';
    if (a === 'extend') until.value = toLocalInput(new Date(new Date(e.value.end_at).getTime() + 30 * 60000).toISOString());
    pending.value = a;
};
const run = (reason: string) =>
    router.post(
        '/admin/voting/control',
        { action: pending.value, reason, until: pending.value === 'extend' ? until.value : undefined },
        {
            preserveScroll: true,
            onSuccess: () => (pending.value = null),
            onError: (errors) => (err.value = Object.values(errors)[0] as string),
        },
    );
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
};
const isOpen = computed(() => e.value.status === 'open');
const isPaused = computed(() => e.value.status === 'paused');
const notClosed = computed(() => ['draft', 'open', 'paused'].includes(e.value.status));
let t: ReturnType<typeof setInterval>;
onMounted(() => (t = setInterval(() => router.reload({ only: ['ballots', 'byChannel', 'log', 'adminElection'] }), 15000)));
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

    <div v-if="can('voting.control')" class="mt-4 flex flex-wrap gap-2">
        <button v-if="e.status === 'draft'" class="btn-primary" @click="ask('open')">Open voting now</button>
        <template v-if="notClosed">
            <button v-if="e.onsite_enabled" class="btn-secondary" @click="ask('pause_onsite')">Pause on-site voting</button>
            <button v-else class="btn-secondary" @click="ask('resume_onsite')">Resume on-site voting</button>
            <button v-if="e.online_enabled" class="btn-secondary" @click="ask('pause_online')">Pause online voting</button>
            <button v-else class="btn-secondary" @click="ask('resume_online')">Resume online voting</button>
            <button
                v-if="isOpen"
                class="btn-secondary text-bad-fg"
                :disabled="!can('voting.control.critical')"
                :title="can('voting.control.critical') ? undefined : 'Chief Commissioner only'"
                @click="ask('suspend_all')"
            >
                Suspend all voting
            </button>
            <button v-if="isPaused" class="btn-secondary" @click="ask('resume_all')">Resume all voting</button>
            <button class="btn-primary" @click="ask('extend')">Extend closing time</button>
            <button
                v-if="isOpen || isPaused"
                class="btn-secondary text-bad-fg sm:ml-auto"
                :disabled="!can('voting.control.critical')"
                :title="can('voting.control.critical') ? undefined : 'Chief Commissioner only'"
                @click="ask('close')"
            >
                Close voting
            </button>
        </template>
    </div>
    <p v-if="!can('voting.control.critical')" class="hint">Suspend and Close need the Chief Commissioner.</p>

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
        :confirm-label="pending ? actions[pending] : ''"
        :danger="pending ? critical.includes(pending) : false"
        :error="err"
        @close="pending = null"
        @confirm="run"
    >
        <div v-if="pending === 'extend'">
            <label class="label" for="until">New closing time</label>
            <input id="until" v-model="until" type="datetime-local" class="input" required />
        </div>
        <p v-if="pending === 'close'" class="text-ink-2 text-sm">Every channel closes now. Candidate totals become available for the canvass.</p>
    </ReasonDialog>
</template>
