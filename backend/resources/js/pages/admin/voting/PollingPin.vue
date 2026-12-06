<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed } from 'vue';

defineOptions({ layout: AdminLayout });

const props = defineProps<{
    officer: { name: string; place: string };
    hasPin: boolean;
    triesLeft: number;
}>();
const form = useForm({ pin: '', pin_confirmation: '' });
const setup = computed(() => !props.hasPin);
const submit = () => {
    form.transform((data) => ({ ...data, pin: data.pin.replace(/\D/g, ''), pin_confirmation: data.pin_confirmation.replace(/\D/g, '') }));
    form.post(setup.value ? '/admin/polling/pin/set' : '/admin/polling/pin/verify', {
        preserveScroll: true,
        onSuccess: () => form.reset(),
    });
};
</script>

<template>
    <Head title="Polling officer screen lock" />
    <PageHeader
        :title="setup ? 'Set your polling PIN' : 'Polling screen locked'"
        :description="`${officer.name} · ${officer.place}`"
        :crumbs="[{ label: 'Voting' }, { label: 'On-site check-in' }, { label: 'Screen lock' }]"
    />
    <div class="max-w-lg">
        <Callout v-if="setup" tone="info" class="mb-4">
            Set a six-digit PIN for quickly unlocking this polling screen. Staff password and email-code sign-in are still required.
        </Callout>
        <form class="card card-pad space-y-4 sm:p-6" @submit.prevent="submit">
            <div>
                <label class="label" for="polling-pin">{{ setup ? 'New 6-digit PIN' : '6-digit PIN' }}</label>
                <input
                    id="polling-pin"
                    v-model="form.pin"
                    class="input mono h-16 text-center text-3xl tracking-[0.4em]"
                    type="password"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="6"
                    pattern="[0-9]{6}"
                    required
                    autofocus
                    @input="form.pin = form.pin.replace(/\D/g, '').slice(0, 6)"
                />
                <p v-if="form.errors.pin" class="error-text">{{ form.errors.pin }}</p>
            </div>
            <div v-if="setup">
                <label class="label" for="polling-pin-confirm">Repeat the PIN</label>
                <input
                    id="polling-pin-confirm"
                    v-model="form.pin_confirmation"
                    class="input mono h-16 text-center text-3xl tracking-[0.4em]"
                    type="password"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="6"
                    pattern="[0-9]{6}"
                    required
                    @input="form.pin_confirmation = form.pin_confirmation.replace(/\D/g, '').slice(0, 6)"
                />
                <p v-if="form.errors.pin_confirmation" class="error-text">{{ form.errors.pin_confirmation }}</p>
                <p class="hint">Avoid repeated digits and easy sequences such as 123456.</p>
            </div>
            <p v-else-if="triesLeft < 5" class="text-wait-fg text-sm font-medium">{{ triesLeft }} of 5 tries left. After that, sign in again with your staff email.</p>
            <button class="btn-primary h-12 w-full" :disabled="form.processing || form.pin.length !== 6 || (setup && form.pin_confirmation.length !== 6)">
                {{ form.processing ? 'Checking…' : setup ? 'Save PIN and open check-in' : 'Unlock check-in' }}
            </button>
            <p class="text-ink-3 text-center text-sm">This PIN only unlocks the polling screen after staff sign-in.</p>
        </form>
        <div class="mt-4 flex justify-between">
            <Link href="/admin/logout" method="post" as="button" class="btn-ghost btn-sm">Sign out</Link>
            <Link href="/admin" class="btn-ghost btn-sm">Staff console</Link>
        </div>
    </div>
</template>
