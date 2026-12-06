<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { AlertTriangle } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
const props = defineProps<{ status: number; error: string; message: string }>();
const titles: Record<number, string> = {
    401: 'Please sign in',
    403: 'Not available',
    404: 'Page not found',
    409: 'Already done',
    503: 'Temporarily unavailable',
};
</script>

<template>
    <Head :title="titles[status] ?? 'Something went wrong'" />
    <div class="mx-auto max-w-md py-10 text-center">
        <div class="bg-warn-bg text-warn-fg mx-auto grid size-14 place-items-center rounded-full">
            <AlertTriangle class="size-7" aria-hidden="true" />
        </div>
        <h1 class="mt-4 text-2xl font-semibold">{{ titles[status] ?? 'Something went wrong' }}</h1>
        <p class="text-ink-3 mt-2">{{ message }}</p>
        <div class="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" class="btn-primary">Go to election home</Link>
            <Link v-if="props.error === 'not_activated'" href="/activate" class="btn-secondary">Activate account</Link>
            <Link v-if="props.error === 'already_voted'" href="/receipt" class="btn-secondary">Check my receipt</Link>
        </div>
    </div>
</template>
