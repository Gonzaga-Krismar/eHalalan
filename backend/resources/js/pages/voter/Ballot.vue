<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { postJson } from '@/lib/http';
import { Head } from '@inertiajs/vue3';
import { Check, ChevronLeft, ChevronRight, ShieldCheck, UserRound } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

/**
 * Official ballot (A.11), review (A.12) and receipt (A.15 on kiosks).
 * Selections live only in this component's memory: never localStorage, never the service worker.
 */
type Candidate = { id: string; full_name: string; party: string; party_acronym: string | null; photo_url: string | null; platform: string | null };
type Position = { id: string; title: string; seats: number; max_votes: number; college: string | null; candidates: Candidate[] };
const props = defineProps<{
    mode: 'online' | 'kiosk';
    electionId: string;
    electionName: string;
    endsAt: string;
    college: string;
    positions: Position[];
    idempotencyKey: string;
    openUrl: string;
    submitUrl: string;
    statusUrl: string;
    kiosk?: { name: string; college_name: string; reset_seconds: number };
}>();

const picks = reactive<Record<string, string[]>>(Object.fromEntries(props.positions.map((p) => [p.id, []])));
const blank = reactive<Record<string, boolean>>({});
const step = ref(0); // 0..n-1 positions, n = review
const view = ref<'ballot' | 'review' | 'sending' | 'receipt'>('ballot');
const confirmOpen = ref(false);
const profile = ref<Candidate | null>(null);
const error = ref('');
const receipt = ref('');
const connected = ref(true);
const statusChecking = ref(false);
const ballotOpened = ref(false);
const opening = ref(false);
const openError = ref('');
const resetLeft = ref(props.kiosk?.reset_seconds ?? 9);

const pos = computed(() => props.positions[step.value]);
const total = props.positions.length;
const answered = (p: Position) => picks[p.id].length > 0 || blank[p.id];

function toggle(p: Position, c: Candidate) {
    blank[p.id] = false;
    const list = picks[p.id];
    if (p.max_votes === 1) {
        picks[p.id] = list[0] === c.id ? [] : [c.id];
        return;
    }
    if (list.includes(c.id)) picks[p.id] = list.filter((x) => x !== c.id);
    else if (list.length < p.max_votes) list.push(c.id);
}
function leaveBlank(p: Position) {
    picks[p.id] = [];
    blank[p.id] = !blank[p.id];
}
const next = () => (step.value < total - 1 ? step.value++ : (view.value = 'review'));
const prev = () => step.value > 0 && step.value--;
const edit = (i: number) => {
    step.value = i;
    view.value = 'ballot';
};

function showReceipt(code: string) {
    receipt.value = code;
    view.value = 'receipt';
    for (const k of Object.keys(picks)) picks[k] = [];
    if (props.mode === 'kiosk') startReset();
}

async function checkSubmissionStatus() {
    statusChecking.value = true;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(props.statusUrl, {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Election-Id': props.electionId,
                    'X-Idempotency-Key': props.idempotencyKey,
                },
            });
            if (!response.ok) throw new Error(`Status check failed with HTTP ${response.status}`);
            const data = (await response.json()) as { status?: string; receipt_code?: string };
            if (data.status === 'recorded' && data.receipt_code) {
                showReceipt(data.receipt_code);
                statusChecking.value = false;
                return;
            }
        } catch {
            // A status lookup is read-only; retry briefly before asking the voter to check again.
        }
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
    view.value = 'review';
    statusChecking.value = false;
    error.value =
        'We could not confirm a receipt yet. Do not assume your vote was not recorded. Keep this page open and check again; resubmitting uses the same key and cannot count a second ballot.';
}

const footerHint = computed(() => {
    const rest = props.positions.slice(step.value + 1);
    if (!rest.length) return 'Last position. Next, review your ballot.';
    const uni = rest.filter((p) => !p.college).length;
    const col = rest.find((p) => p.college);
    const parts = [];
    if (uni) parts.push(`+ ${uni} more ${uni === 1 ? 'seat' : 'seats'}`);
    if (col) parts.push(`${uni ? 'then ' : ''}${col.title} for ${props.college}`);
    return parts.join(', ');
});
const nameOf = (p: Position, id: string) => p.candidates.find((c) => c.id === id)?.full_name ?? '';

async function markBallotOpened(): Promise<boolean> {
    if (ballotOpened.value) return true;
    opening.value = true;
    openError.value = '';
    try {
        const res = await postJson<{ opened?: boolean; message?: string }>(props.openUrl, {});
        if (res.status === 200 && res.data?.opened) {
            ballotOpened.value = true;
            return true;
        }
        openError.value = res.data?.message ?? 'We could not confirm that your ballot was opened. Retry while connected.';
    } catch {
        openError.value = 'We could not confirm that your ballot was opened. Check your connection and retry.';
    } finally {
        opening.value = false;
    }

    return false;
}

let openRequest: Promise<boolean> | undefined;
function retryBallotOpen() {
    openRequest = markBallotOpened();
}

async function submit() {
    confirmOpen.value = false;
    if (!connected.value) {
        error.value = 'This kiosk is disconnected. Nothing was sent. Wait for "Connected", then submit again.';
        return;
    }
    if (openRequest) await openRequest;
    if (!ballotOpened.value) {
        openRequest = markBallotOpened();
        await openRequest;
    }
    view.value = 'sending';
    error.value = '';
    const body = { idempotency_key: props.idempotencyKey, selections: Object.fromEntries(props.positions.map((p) => [p.id, [...picks[p.id]]])) };
    // Retries reuse the same idempotency key, so a lost response can never create a second ballot.
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await postJson<{ receipt_code?: string; message?: string; error?: string }>(props.submitUrl, body);
            if ((res.status === 200 || res.status === 201) && res.data?.receipt_code) {
                showReceipt(res.data.receipt_code);
                return;
            }
            if (res.status === 401 || res.status === 419) {
                await checkSubmissionStatus();
                return;
            }
            if (res.status === 503 && attempt < 2) {
                await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
                continue;
            }
            error.value = res.data?.message ?? 'Your vote was not recorded. Please try again.';
            view.value = 'review';
            return;
        } catch {
            await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
    }
    await checkSubmissionStatus();
}

let resetTimer: ReturnType<typeof setInterval> | undefined;
function startReset() {
    resetTimer = setInterval(() => {
        resetLeft.value--;
        if (resetLeft.value <= 0) finish();
    }, 1000);
}
function finish() {
    if (resetTimer) clearInterval(resetTimer);
    receipt.value = '';
    // Full reload wipes every bit of page state.
    window.location.replace(props.mode === 'kiosk' ? '/onsite' : '/');
}

const onConn = (e: Event) => (connected.value = (e as CustomEvent<boolean>).detail);
const beforeUnload = (e: BeforeUnloadEvent) => {
    if (view.value === 'ballot' || view.value === 'review') e.preventDefault();
};
onMounted(() => {
    window.addEventListener('kiosk-connection', onConn);
    window.addEventListener('beforeunload', beforeUnload);
    openRequest = markBallotOpened();
});
onBeforeUnmount(() => {
    window.removeEventListener('kiosk-connection', onConn);
    window.removeEventListener('beforeunload', beforeUnload);
    if (resetTimer) clearInterval(resetTimer);
});

let healthTimer: ReturnType<typeof setInterval> | undefined;
if (props.mode === 'kiosk') {
    const check = async () => {
        try {
            connected.value = (await fetch('/health', { cache: 'no-store' })).ok;
        } catch {
            connected.value = false;
        }
    };
    onMounted(() => {
        check();
        healthTimer = setInterval(check, 10000);
    });
    onBeforeUnmount(() => healthTimer && clearInterval(healthTimer));
}
</script>

<template>
    <Head :title="view === 'receipt' ? 'Vote recorded' : 'Official ballot'" />
    <div class="bg-canvas min-h-dvh" :class="mode === 'kiosk' && 'select-none'">
        <header class="border-line bg-surface sticky top-0 z-20 border-b">
            <div class="mx-auto flex h-14 items-center justify-between gap-3 px-4" :class="mode === 'kiosk' ? 'max-w-3xl' : 'max-w-md'">
                <div class="flex items-center gap-2.5">
                    <Logo :wordmark="false" :size="28" />
                    <h1 class="text-[17px] font-semibold">
                        {{ view === 'review' ? 'Review your ballot' : view === 'receipt' ? 'Vote recorded' : 'Official ballot' }}
                    </h1>
                </div>
                <p
                    v-if="mode === 'kiosk'"
                    class="flex items-center gap-2 text-sm font-medium"
                    :class="connected ? 'text-ok-fg' : 'text-bad-fg'"
                    aria-live="polite"
                >
                    <span class="size-2.5 rounded-full" :class="connected ? 'bg-ok-dot' : 'bg-bad-dot animate-pulse'" />{{
                        connected ? 'Connected' : 'Disconnected'
                    }}
                </p>
            </div>
        </header>
        <div
            v-if="mode === 'kiosk' && !connected && view !== 'receipt'"
            class="bg-bad-bg text-bad-fg px-4 py-2.5 text-center text-sm font-medium"
            role="alert"
        >
            Connection lost. Do not submit yet. Tell the polling officer.
        </div>

        <main class="mx-auto px-4 pt-5 pb-36" :class="mode === 'kiosk' ? 'max-w-3xl' : 'max-w-md'">
            <Callout v-if="openError && view !== 'receipt'" tone="warn" title="Ballot opening not confirmed">
                {{ openError }}
                <button type="button" class="link mt-2" :disabled="opening || view === 'sending'" @click="retryBallotOpen">
                    {{ opening ? 'Confirming…' : 'Retry confirmation' }}
                </button>
            </Callout>

            <!-- Ballot: one position per step -->
            <template v-if="view === 'ballot' && pos">
                <div class="text-ink-3 flex items-center justify-between text-sm">
                    <span class="eyebrow">{{ electionName }}</span>
                    <span class="num">Position {{ step + 1 }} of {{ total }}</span>
                </div>
                <div
                    class="bg-mute-bg mt-2 h-2 overflow-hidden rounded-full"
                    role="progressbar"
                    :aria-valuenow="step + 1"
                    aria-valuemin="1"
                    :aria-valuemax="total"
                    :aria-label="`Position ${step + 1} of ${total}`"
                >
                    <div class="bg-brand-700 h-full rounded-full transition-all" :style="{ width: ((step + 1) / total) * 100 + '%' }" />
                </div>

                <fieldset class="mt-6">
                    <legend class="flex w-full flex-wrap items-baseline justify-between gap-x-3">
                        <span class="text-ink text-[22px] font-semibold"
                            >{{ pos.title }}<span v-if="pos.college" class="text-ink-3">, {{ college }}</span></span
                        >
                        <span class="text-ink-3 text-[15px]"
                            >Vote for {{ pos.max_votes
                            }}<span v-if="pos.max_votes > 1" class="num"> · {{ picks[pos.id].length }} of {{ pos.max_votes }} chosen</span></span
                        >
                    </legend>

                    <ul class="mt-4 space-y-3">
                        <li v-for="c in pos.candidates" :key="c.id">
                            <div
                                class="bg-surface flex items-stretch overflow-hidden rounded-xl border transition-colors"
                                :class="
                                    picks[pos.id].includes(c.id)
                                        ? 'border-brand-700 bg-brand-50 ring-brand-700 dark:bg-brand-950 ring-1'
                                        : 'border-line hover:border-line-strong'
                                "
                            >
                                <label class="flex min-h-[72px] flex-1 cursor-pointer items-center gap-4 px-4 py-3">
                                    <input
                                        :type="pos.max_votes === 1 ? 'radio' : 'checkbox'"
                                        :name="pos.id"
                                        :checked="picks[pos.id].includes(c.id)"
                                        :disabled="pos.max_votes > 1 && !picks[pos.id].includes(c.id) && picks[pos.id].length >= pos.max_votes"
                                        class="accent-brand-700 size-6 shrink-0"
                                        @change="toggle(pos, c)"
                                    />
                                    <span class="min-w-0">
                                        <span class="text-ink block text-[17px] font-medium">{{ c.full_name }}</span>
                                        <span class="text-ink-3 block text-[15px]">{{ c.party }}</span>
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    class="border-line text-brand-700 hover:bg-surface-2 dark:text-brand-300 border-l px-4 text-sm font-medium"
                                    :aria-label="`Profile of ${c.full_name}`"
                                    @click="profile = c"
                                >
                                    Profile
                                </button>
                            </div>
                        </li>
                        <li>
                            <label
                                class="bg-surface flex min-h-[64px] cursor-pointer items-center gap-4 rounded-xl border px-4 py-3"
                                :class="blank[pos.id] ? 'border-brand-700 ring-brand-700 ring-1' : 'border-line'"
                            >
                                <input type="checkbox" :checked="blank[pos.id]" class="accent-brand-700 size-6" @change="leaveBlank(pos)" />
                                <span class="text-[17px] font-medium">Leave blank</span>
                            </label>
                        </li>
                    </ul>
                    <p v-if="pos.max_votes > 1 && picks[pos.id].length >= pos.max_votes" class="text-ink-3 mt-3 text-sm" aria-live="polite">
                        You chose the most allowed. Unselect one to change.
                    </p>
                </fieldset>
                <p class="text-ink-3 mt-5 text-sm">{{ footerHint }}</p>
            </template>

            <!-- Review (A.12) -->
            <template v-else-if="view === 'review' || view === 'sending'">
                <p class="text-ink-3">Check every position. You cannot change your ballot after you submit.</p>
                <ul class="card divide-line mt-4 divide-y">
                    <li v-for="(p, i) in positions" :key="p.id">
                        <button
                            type="button"
                            class="hover:bg-surface-2 flex w-full items-start justify-between gap-4 px-5 py-4 text-left"
                            :disabled="view === 'sending'"
                            @click="edit(i)"
                        >
                            <span class="text-ink-3"
                                >{{ p.title }}<span v-if="p.college">, {{ college }}</span></span
                            >
                            <span class="text-right">
                                <span v-for="id in picks[p.id]" :key="id" class="text-ink block font-medium">{{ nameOf(p, id) }}</span>
                                <span v-if="!picks[p.id].length" class="text-ink-3">Left blank</span>
                            </span>
                        </button>
                    </li>
                </ul>
                <div v-if="error" class="mt-4">
                    <Callout tone="bad">{{ error }}</Callout>
                </div>
            </template>

            <!-- Receipt (A.15) -->
            <template v-else-if="view === 'receipt'">
                <div class="card card-pad mt-4 text-center sm:p-10">
                    <div class="bg-ok-bg text-ok-fg mx-auto grid size-16 place-items-center rounded-full">
                        <Check class="size-9" :stroke-width="2.5" />
                    </div>
                    <h2 class="mt-4 text-2xl font-semibold" tabindex="-1">Vote recorded</h2>
                    <p class="text-ink-3 mt-1">Your receipt code</p>
                    <p class="mono text-ink mt-2 text-3xl font-semibold tracking-[0.12em]" aria-live="polite">{{ receipt }}</p>
                    <p class="text-ink-2 mx-auto mt-4 max-w-sm">Keep this code. You can't vote again in this election.</p>
                    <p class="text-ink-3 mt-2 flex items-center justify-center gap-1.5 text-[13px]">
                        <ShieldCheck class="size-4" />The receipt does not show your choices.
                    </p>
                    <template v-if="mode === 'kiosk'">
                        <p class="text-ink-2 mt-8" aria-live="polite">
                            This device will reset in <span class="num font-semibold">{{ resetLeft }}</span> seconds
                        </p>
                        <div class="bg-mute-bg mx-auto mt-3 h-2 max-w-sm overflow-hidden rounded-full">
                            <div
                                class="bg-brand-700 h-full transition-all duration-1000 ease-linear"
                                :style="{ width: (resetLeft / (kiosk?.reset_seconds ?? 9)) * 100 + '%' }"
                            />
                        </div>
                        <button class="btn-secondary mt-6" @click="finish">Finish now</button>
                    </template>
                    <template v-else>
                        <p class="text-ink-3 mt-6 text-sm">You have been signed out.</p>
                        <button class="btn-primary mt-4" @click="finish">Done</button>
                    </template>
                </div>
            </template>
        </main>

        <!-- Sticky action bar -->
        <footer v-if="view !== 'receipt'" class="border-line bg-surface fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)]">
            <div class="mx-auto flex flex-col gap-2 px-4 py-3" :class="mode === 'kiosk' ? 'max-w-3xl' : 'max-w-md'">
                <template v-if="view === 'ballot'">
                    <div class="flex gap-2">
                        <button v-if="step > 0" class="btn-secondary h-14 px-4" aria-label="Previous position" @click="prev">
                            <ChevronLeft class="size-5" />
                        </button>
                        <button class="btn-primary h-14 flex-1 text-base" :disabled="!answered(pos)" @click="next">
                            {{ step < total - 1 ? 'Next position' : 'Review ballot' }}<ChevronRight class="size-5" />
                        </button>
                    </div>
                    <p v-if="!answered(pos)" class="text-ink-3 text-center text-[13px]">Choose a candidate or "Leave blank" to continue.</p>
                </template>
                <template v-else>
                    <button
                        class="btn-primary h-14 w-full text-base"
                        :disabled="view === 'sending' || statusChecking || (mode === 'kiosk' && !connected)"
                        @click="confirmOpen = true"
                    >
                        {{ view === 'sending' ? 'Recording your vote…' : 'Submit ballot' }}
                    </button>
                    <button
                        v-if="error"
                        type="button"
                        class="link mx-auto py-1 text-[15px]"
                        :disabled="statusChecking"
                        @click="checkSubmissionStatus"
                    >
                        {{ statusChecking ? 'Checking submission status…' : 'Check submission status' }}
                    </button>
                    <button class="link mx-auto flex items-center gap-1 py-1 text-[15px]" :disabled="view === 'sending'" @click="edit(0)">
                        <ChevronLeft class="size-4" />Change a choice
                    </button>
                </template>
            </div>
        </footer>
    </div>

    <Modal
        :open="confirmOpen"
        title="Submit your ballot?"
        description="After you submit, you cannot change your choices or vote again in this election."
        @close="confirmOpen = false"
    >
        <p class="text-ink-2">Your ballot is stored without your name or student ID. You will get a receipt code.</p>
        <template #footer>
            <button class="btn-secondary" @click="confirmOpen = false">Go back</button>
            <button class="btn-primary" @click="submit">Yes, submit ballot</button>
        </template>
    </Modal>

    <Modal :open="!!profile" :title="profile?.full_name ?? ''" :description="profile?.party" variant="sheet" @close="profile = null">
        <div v-if="profile" class="space-y-4">
            <img v-if="profile.photo_url" :src="profile.photo_url" :alt="`Photo of ${profile.full_name}`" class="size-24 rounded-xl object-cover" />
            <div v-else class="bg-mute-bg text-ink-3 grid size-24 place-items-center rounded-xl"><UserRound class="size-10" /></div>
            <h3 class="font-semibold">Plan of action</h3>
            <p class="text-ink-2 whitespace-pre-line">{{ profile.platform || 'No plan of action submitted.' }}</p>
        </div>
        <template #footer><button class="btn-secondary" @click="profile = null">Back to ballot</button></template>
    </Modal>
    <Toasts />
</template>
