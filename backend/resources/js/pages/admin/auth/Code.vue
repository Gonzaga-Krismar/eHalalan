<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import DevCode from '@/components/ehalalan/DevCode.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import OtpInput from '@/components/ehalalan/OtpInput.vue';
import { formErr } from '@/lib/errors';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { watch } from 'vue';

defineProps<{ email: string }>();
const form = useForm({ code: '' });
watch(
    () => form.code,
    (c) => c.length === 6 && form.post('/admin/login/code', { onError: () => (form.code = '') }),
);
</script>

<template>
    <Head title="Enter your code" />
    <div class="bg-canvas grid min-h-dvh place-items-center px-4 py-10">
        <div class="w-full max-w-sm">
            <div class="mb-6 text-center"><Logo :size="40" /></div>
            <DevCode />
            <div class="card card-pad space-y-4 sm:p-6">
                <h1 class="text-lg font-semibold">Check your email</h1>
                <p class="text-ink-3 text-sm">We sent a 6-digit code to {{ email }}. It expires in 10 minutes.</p>
                <OtpInput v-model="form.code" :invalid="!!formErr(form)" />
                <Callout v-if="formErr(form)" tone="bad">{{ formErr(form) }}</Callout>
                <Link href="/admin/logout" method="post" as="button" class="link text-sm">Use a different account</Link>
            </div>
        </div>
    </div>
</template>
