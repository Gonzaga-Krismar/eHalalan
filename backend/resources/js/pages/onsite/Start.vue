<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import KioskLayout from '@/layouts/KioskLayout.vue';
import { formErr } from '@/lib/errors';
import { Head, useForm } from '@inertiajs/vue3';
import { EyeOff } from 'lucide-vue-next';

defineProps<{
    device: { name: string; college: string; college_name: string; polling_place: string | null };
    open: boolean;
    recoveryMode: boolean;
    electionName: string | null;
}>();
const form = useForm({ student_id: '', code: '' });
const submit = () => form.post('/onsite/start', { onError: () => form.reset('code') });
</script>

<template>
    <Head title="On-site voting" />
    <KioskLayout :place="`${device.college} polling place`" v-slot="{ connected }">
        <div class="mx-auto grid w-full max-w-3xl flex-1 items-center gap-10 md:grid-cols-[1fr_1.1fr]">
            <div>
                <p class="eyebrow">{{ electionName }}</p>
                <h1 class="mt-2 text-3xl font-semibold">Start your ballot</h1>
                <p class="text-ink-2 mt-3 text-lg">Get your code from the polling officer.</p>
                <p class="bg-surface text-ink-2 mt-6 flex items-start gap-3 rounded-xl p-4">
                    <EyeOff class="text-brand-700 mt-0.5 size-5 shrink-0" />Vote privately; the officer won't see your ballot.
                </p>
                <p class="text-ink-3 mt-4 text-sm">{{ device.polling_place }} · {{ device.name }}</p>
            </div>
            <form class="card card-pad space-y-5 sm:p-8" @submit.prevent="submit">
                <Callout v-if="recoveryMode" tone="warn">Voting is closed for now while election records are reconciled. Ask the polling officer for an update.</Callout>
                <Callout v-else-if="!open" tone="warn">On-site voting is not open right now.</Callout>
                <div>
                    <label class="label text-base" for="sid">Student ID</label>
                    <input
                        id="sid"
                        v-model="form.student_id"
                        class="input mono h-14 text-xl uppercase"
                        autocomplete="off"
                        required
                        maxlength="20"
                        placeholder="2024-00123"
                    />
                </div>
                <div>
                    <label class="label text-base" for="code">On-site code</label>
                    <input
                        id="code"
                        v-model="form.code"
                        class="input mono h-14 text-2xl tracking-[0.4em]"
                        inputmode="numeric"
                        autocomplete="off"
                        required
                        maxlength="6"
                        placeholder="••••••"
                    />
                </div>
                <Callout v-if="formErr(form)" tone="bad">{{ formErr(form) }}</Callout>
                <button class="btn-primary h-14 w-full text-lg" :disabled="form.processing || !open || !connected">Start my ballot</button>
            </form>
        </div>
    </KioskLayout>
</template>
