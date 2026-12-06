<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import OtpInput from '@/components/ehalalan/OtpInput.vue';
import StepIndicator from '@/components/ehalalan/StepIndicator.vue';
import VoterMobileLayout from '@/layouts/VoterMobileLayout.vue';
import { formErr } from '@/lib/errors';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { BadgeCheck, IdCard } from 'lucide-vue-next';
import { watch } from 'vue';

defineOptions({ layout: (h: any, page: any) => h(VoterMobileLayout, { back: '/', title: 'Activate voter account' }, () => page) });
const props = defineProps<{
    step: 'details' | 'code' | 'done';
    studentId: string | null;
    maskedEmail: string | null;
    status: string | null;
    college: string | null;
}>();
const details = useForm({ student_id: '', email: '', consent: false });
const code = useForm({ code: '', student_id: props.studentId ?? '' });
watch(
    () => code.code,
    (c) => c.length === 6 && code.post('/voter/activate/verify', { onError: () => (code.code = '') }),
);
const stepIndex = { details: 0, code: 1, done: 2 }[props.step];
</script>

<template>
    <Head title="Activate your voter account" />
    <StepIndicator class="mb-6" :steps="['Your details', 'Verify email', 'Show your ID']" :current="stepIndex" />

    <form v-if="step === 'details'" class="space-y-5" @submit.prevent="details.post('/voter/activate')">
        <div>
            <label class="label" for="sid">Student ID</label>
            <input
                id="sid"
                v-model="details.student_id"
                class="input mono uppercase"
                placeholder="2024-00123"
                required
                maxlength="20"
                autocomplete="username"
            />
        </div>
        <div>
            <label class="label" for="email">Email</label>
            <input id="email" v-model="details.email" type="email" class="input" placeholder="you@cmu.edu.ph" required autocomplete="email" />
            <p class="hint">One email per student ID. We send sign-in codes here.</p>
        </div>
        <div class="card card-pad text-ink-2 space-y-3 text-sm">
            <p class="text-ink font-semibold">Privacy notice (RA 10173)</p>
            <p>
                ELECOM uses your student ID, name, college, program, year level, enrollment status and email only to confirm you can vote and to send
                you codes. Your ballot is stored without your identity. Your CMU ID is checked in person and never photographed or stored.
                <Link href="/privacy" class="link">Full notice</Link>
            </p>
            <label class="flex items-start gap-3">
                <input v-model="details.consent" type="checkbox" class="accent-brand-700 mt-0.5 size-5 shrink-0" required />
                <span>I have read the privacy notice and I consent to this processing.</span>
            </label>
        </div>
        <Callout v-if="formErr(details) || details.errors.email || details.errors.consent" tone="bad">{{
            formErr(details) || details.errors.email || details.errors.consent
        }}</Callout>
        <button class="btn-primary h-12 w-full" :disabled="details.processing || !details.consent">Send verification code</button>
    </form>

    <div v-else-if="step === 'code'">
        <h2 class="text-xl font-semibold">Check your email</h2>
        <p class="text-ink-3 mt-1">
            We sent a 6-digit code to <span class="text-ink-2 font-medium">{{ maskedEmail }}</span
            >.
        </p>
        <OtpInput v-model="code.code" class="mt-6" :invalid="!!formErr(code)" />
        <div v-if="formErr(code)" class="mt-4">
            <Callout tone="bad">{{ formErr(code) }}</Callout>
        </div>
        <p class="text-ink-3 mt-5 text-sm">
            Wrong email or no code? <Link href="/activate?restart=1" class="link">Start again</Link> after a minute.
        </p>
    </div>

    <div v-else class="space-y-5">
        <div class="card card-pad text-center">
            <div class="bg-ok-bg text-ok-fg mx-auto grid size-14 place-items-center rounded-full"><BadgeCheck class="size-7" /></div>
            <h2 class="mt-3 text-xl font-semibold">{{ status === 'active' ? 'Your account is active' : 'Verified, awaiting in-person approval' }}</h2>
            <p class="text-ink-3 mt-1">
                {{ status === 'active' ? 'You can sign in and vote when voting opens.' : 'One last step before you can vote online.' }}
            </p>
        </div>
        <div v-if="status !== 'active'" class="card card-pad flex gap-3">
            <IdCard class="text-brand-700 dark:text-brand-300 mt-0.5 size-6 shrink-0" />
            <div class="text-ink-2 text-sm">
                <p class="text-ink font-semibold">Show your CMU ID to your college electoral representative</p>
                <p class="mt-1">
                    Visit the {{ college ?? 'college' }} ELECOM desk. They check your ID in person and approve your account. Your ID is never
                    photographed or stored.
                </p>
            </div>
        </div>
        <Link href="/" class="btn-secondary w-full">Back to election home</Link>
    </div>
</template>
