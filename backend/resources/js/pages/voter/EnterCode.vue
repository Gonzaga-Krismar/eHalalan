<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import OtpInput from '@/components/ehalalan/OtpInput.vue';
import VoterMobileLayout from '@/layouts/VoterMobileLayout.vue';
import { formErr } from '@/lib/errors';
import { Head, router, useForm } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

defineOptions({ layout: (h: any, page: any) => h(VoterMobileLayout, { back: '/vote', title: 'Enter code' }, () => page) });
const props = defineProps<{ maskedEmail: string; studentId: string; intent: string; resendIn: number }>();
const form = useForm({ code: '', student_id: props.studentId });
const left = ref(props.resendIn);
let t: ReturnType<typeof setInterval>;
onMounted(() => (t = setInterval(() => left.value > 0 && left.value--, 1000)));
onBeforeUnmount(() => clearInterval(t));
const submit = () => form.code.length === 6 && form.post('/login/verify', { onError: () => (form.code = '') });
watch(
    () => form.code,
    (c) => c.length === 6 && submit(),
);
const resend = () => router.post('/login/code', { student_id: props.studentId, intent: props.intent }, { onSuccess: () => (left.value = 45) });
const mmss = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`);
</script>

<template>
    <Head title="Enter code" />
    <h2 class="text-xl font-semibold">Check your email</h2>
    <p class="text-ink-3 mt-1">
        Code sent to <span class="text-ink-2 font-medium">{{ maskedEmail }}</span>
    </p>
    <form class="mt-6" @submit.prevent="submit">
        <OtpInput v-model="form.code" :invalid="!!formErr(form)" />
        <div v-if="formErr(form) || form.errors.code" class="mt-4">
            <Callout tone="bad">{{ formErr(form) || form.errors.code }}</Callout>
        </div>
        <p class="text-ink-3 mt-5 text-center text-sm" aria-live="polite">
            <template v-if="left > 0"
                >Resend code in <span class="num">{{ mmss }}</span></template
            >
            <button v-else type="button" class="link" @click="resend">Resend code</button>
        </p>
        <button class="btn-primary mt-8 h-14 w-full text-base" :disabled="form.code.length < 6 || form.processing">Sign in</button>
        <p class="text-ink-3 mt-4 text-center text-[13px]">The code works once and expires in 10 minutes. ELECOM will never ask you for it.</p>
    </form>
</template>
