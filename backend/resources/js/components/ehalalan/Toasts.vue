<script setup lang="ts">
import type { SharedProps } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { AlertTriangle, CheckCircle2, X } from 'lucide-vue-next';
import { onBeforeUnmount, ref } from 'vue';

type Toast = { id: number; tone: 'ok' | 'bad'; text: string };
const toasts = ref<Toast[]>([]);
const page = usePage<SharedProps>();
let n = 0;
const push = (tone: Toast['tone'], text: string) => {
    const id = ++n;
    toasts.value.push({ id, tone, text });
    setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), tone === 'bad' ? 9000 : 5000);
};
const read = () => {
    const f = page.props.flash;
    if (f?.success) push('ok', f.success);
    if (f?.error) push('bad', f.error);
};
read();
const off = router.on('success', () => read());
onBeforeUnmount(off);
</script>

<template>
    <div
        class="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4 sm:top-auto sm:right-4 sm:bottom-4 sm:left-auto sm:items-end"
        aria-live="polite"
        role="status"
    >
        <TransitionGroup
            enter-from-class="opacity-0 translate-y-2"
            leave-to-class="opacity-0"
            enter-active-class="transition duration-200"
            leave-active-class="transition duration-150"
        >
            <div
                v-for="t in toasts"
                :key="t.id"
                class="border-line bg-surface shadow-overlay pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm"
            >
                <CheckCircle2 v-if="t.tone === 'ok'" class="text-ok-dot mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <AlertTriangle v-else class="text-bad-dot mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <p class="text-ink flex-1">{{ t.text }}</p>
                <button class="text-ink-3 hover:text-ink" aria-label="Dismiss" @click="toasts = toasts.filter((x) => x.id !== t.id)">
                    <X class="size-4" />
                </button>
            </div>
        </TransitionGroup>
    </div>
</template>
