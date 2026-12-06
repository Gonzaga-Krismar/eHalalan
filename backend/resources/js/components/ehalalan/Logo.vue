<script setup lang="ts">
withDefaults(defineProps<{ wordmark?: boolean; size?: number }>(), { wordmark: true, size: 32 });
</script>

<template>
    <span class="inline-flex items-center gap-2.5">
        <svg :width="size" :height="size" viewBox="0 0 40 40" aria-hidden="true" class="shrink-0">
            <rect width="40" height="40" rx="10" fill="#16623f" />
            <text x="20" y="25.5" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="21" font-weight="700" fill="#fff">
                e
            </text>
            <rect x="12" y="30" width="16" height="3" rx="1.5" fill="#e3b23c" />
        </svg>
        <span v-if="wordmark" class="text-ink text-[17px] font-bold tracking-[0.04em]"
            >e<span class="text-brand-700 dark:text-brand-300">HALALAN</span></span
        >
        <span v-else class="sr-only">eHALALAN</span>
    </span>
</template>
