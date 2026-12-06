<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { useShared } from '@/composables/useShared';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtTime } from '@/lib/format';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed } from 'vue';

defineOptions({ layout: PublicLayout });
const props = defineProps<{ intent: 'vote' | 'account' }>();
const { props: shared } = useShared();
const e = computed(() => shared.value.election);
const form = useForm({ student_id: '', intent: props.intent });
const error = computed(() => formErr(form) || form.errors.student_id);
</script>

<template>
    <Head :title="intent === 'vote' ? 'Sign in to vote' : 'Sign in'" />
    <div class="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-md flex-col">
        <p class="text-ink mb-4 text-[15px] font-semibold md:hidden">eHALALAN · {{ e?.name }}</p>
        <div v-if="intent === 'vote'" class="mb-5">
            <StatusPill v-if="e?.recovery_mode" tone="warn" size="md">Voting is closed for now · recovery mode</StatusPill>
            <StatusPill v-else-if="e?.online_open" tone="ok" size="md">Voting open · until {{ fmtTime(e.end_at) }}</StatusPill>
            <StatusPill v-else-if="e?.status === 'paused'" tone="warn" size="md">Voting suspended</StatusPill>
            <StatusPill v-else tone="mute" size="md">Online voting is not open</StatusPill>
        </div>
        <form class="flex flex-1 flex-col" @submit.prevent="form.post('/login/code')">
            <h1 class="text-xl font-semibold">{{ intent === 'vote' ? 'Sign in to vote' : 'Sign in to your voter account' }}</h1>
            <p class="text-ink-3 mt-1">Use the Student ID on your CMU ID card.</p>
            <label class="label mt-6" for="sid">Student ID</label>
            <input
                id="sid"
                v-model="form.student_id"
                class="input mono h-14 text-lg tracking-wide uppercase"
                inputmode="text"
                autocomplete="username"
                placeholder="2024-00123"
                required
                maxlength="20"
                :aria-invalid="!!error || undefined"
                aria-describedby="sid-hint sid-err"
            />
            <p id="sid-hint" class="hint">We'll send a 6-digit code to the email on the voter list.</p>
            <div v-if="error" id="sid-err" class="mt-4">
                <Callout tone="bad">{{ error }}</Callout>
            </div>
            <div class="mt-auto space-y-3 pt-8">
                <button class="btn-primary h-14 w-full text-base" :disabled="form.processing">Send code</button>
                <p class="text-ink-3 text-center text-sm">Not activated yet? <Link href="/activate" class="link">Activate your account</Link></p>
                <p v-if="intent === 'vote'" class="text-ink-3 text-center text-sm">
                    <Link href="/vote?intent=account" class="link">Sign in for candidacy, corrections or complaints</Link>
                </p>
            </div>
        </form>
    </div>
</template>
