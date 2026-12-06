<script setup lang="ts">
import Logo from '@/components/ehalalan/Logo.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { onBeforeUnmount, onMounted, ref } from 'vue';

/** Tablet kiosk at a polling place. Polls /health; when the link drops, the page shows Disconnected and blocks submitting. */
defineProps<{ place: string }>();
const connected = ref(true);
let t: ReturnType<typeof setInterval>;
const check = async () => {
    try {
        const r = await fetch('/health', { cache: 'no-store', headers: { Accept: 'application/json' } });
        connected.value = r.ok;
    } catch {
        connected.value = false;
    }
    window.dispatchEvent(new CustomEvent('kiosk-connection', { detail: connected.value }));
};
onMounted(() => {
    check();
    t = setInterval(check, 10000);
});
onBeforeUnmount(() => clearInterval(t));
defineExpose({ connected });
</script>

<template>
    <div class="bg-canvas flex min-h-dvh flex-col select-none">
        <header class="border-line bg-surface border-b">
            <div class="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-6">
                <div class="flex items-center gap-3">
                    <Logo :wordmark="false" :size="34" />
                    <p class="text-lg font-semibold">On-site voting · {{ place }}</p>
                </div>
                <p class="flex items-center gap-2 text-sm font-medium" :class="connected ? 'text-ok-fg' : 'text-bad-fg'" aria-live="polite">
                    <span class="size-2.5 rounded-full" :class="connected ? 'bg-ok-dot' : 'bg-bad-dot animate-pulse'" aria-hidden="true" />{{
                        connected ? 'Connected' : 'Disconnected'
                    }}
                </p>
            </div>
        </header>
        <div v-if="!connected" class="bg-bad-bg text-bad-fg px-6 py-3 text-center font-medium" role="alert">
            Connection lost. Please wait; do not submit. Tell the polling officer.
        </div>
        <main id="main" class="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-8"><slot :connected="connected" /></main>
        <Toasts />
    </div>
</template>
