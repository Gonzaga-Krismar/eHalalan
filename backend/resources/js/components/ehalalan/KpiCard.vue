<script setup lang="ts">
defineProps<{ label: string; value: string | number; sub?: string; tone?: 'brand' | 'plain' }>();
</script>

<template>
    <div class="card card-pad">
        <p class="text-ink-3 text-[13px] font-medium">{{ label }}</p>
        <p class="num mt-1 text-[28px] leading-tight font-semibold" :class="tone === 'brand' ? 'text-brand-700 dark:text-brand-300' : 'text-ink'">
            {{ value }}
        </p>
        <p v-if="sub" class="num text-ink-3 mt-0.5 text-[13px]">{{ sub }}</p>
        <slot />
    </div>
</template>
