<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { formErr } from '@/lib/errors';
import { Head, Link, useForm } from '@inertiajs/vue3';

const form = useForm({ email: '', password: '' });
</script>

<template>
    <Head title="Staff sign-in" />
    <div class="bg-canvas grid min-h-dvh place-items-center px-4 py-10">
        <div class="w-full max-w-sm">
            <div class="mb-6 text-center">
                <Logo :size="40" />
                <p class="text-ink-3 mt-3 text-sm">ELECOM console</p>
            </div>
            <form class="card card-pad space-y-4 sm:p-6" @submit.prevent="form.post('/admin/login', { onFinish: () => form.reset('password') })">
                <h1 class="text-lg font-semibold">Staff sign-in</h1>
                <div>
                    <label class="label" for="email">Email</label
                    ><input id="email" v-model="form.email" type="email" class="input" autocomplete="username" required autofocus />
                </div>
                <div>
                    <label class="label" for="pw">Password</label
                    ><input id="pw" v-model="form.password" type="password" class="input" autocomplete="current-password" required />
                </div>
                <Callout v-if="formErr(form) || form.errors.email" tone="bad">{{ formErr(form) || form.errors.email }}</Callout>
                <button class="btn-primary w-full" :disabled="form.processing">Continue</button>
                <p class="text-ink-3 text-center text-[13px]">Next, we email you a 6-digit code.</p>
            </form>
            <p class="mt-6 text-center text-sm"><Link href="/" class="link">Back to the public site</Link></p>
        </div>
        <Toasts />
    </div>
</template>
