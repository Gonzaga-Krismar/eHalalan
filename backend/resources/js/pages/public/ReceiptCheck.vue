<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtDate } from '@/lib/format';
import { Head, useForm } from '@inertiajs/vue3';

defineOptions({ layout: PublicLayout });
defineProps<{ result: { found: boolean; code: string; election?: string; date?: string } | null }>();
const form = useForm({ receipt_code: '' });
</script>

<template>
    <Head title="Check my receipt" />
    <div class="mx-auto max-w-md">
        <h1 class="text-xl font-semibold md:text-2xl">Has my vote been recorded?</h1>
        <p class="text-ink-3 mt-1">
            Enter the receipt code you got after voting. We only confirm that a vote with this receipt was recorded. Receipts never show choices.
        </p>
        <form class="card card-pad mt-5 space-y-4" @submit.prevent="form.post('/receipt', { preserveScroll: true })">
            <div>
                <label class="label" for="rc">Receipt code</label>
                <input
                    id="rc"
                    v-model="form.receipt_code"
                    class="input mono tracking-widest uppercase"
                    placeholder="7KQ-4P2-XM"
                    autocomplete="off"
                    required
                    maxlength="16"
                />
                <p v-if="form.errors.receipt_code || formErr(form)" class="error-text">{{ form.errors.receipt_code || formErr(form) }}</p>
            </div>
            <button class="btn-primary w-full" :disabled="form.processing">Check</button>
        </form>
        <div v-if="result" class="mt-4" aria-live="polite">
            <Callout v-if="result.found" tone="ok" title="Recorded"
                >Receipt <span class="mono">{{ result.code }}</span> was recorded in {{ result.election }} on
                {{ fmtDate(result.date, { month: 'long', day: 'numeric', year: 'numeric' }) }}.</Callout
            >
            <Callout v-else tone="warn" title="Not found"
                >No vote has receipt <span class="mono">{{ result.code }}</span
                >. Check for typos. If you are sure, talk to ELECOM.</Callout
            >
        </div>
    </div>
</template>
