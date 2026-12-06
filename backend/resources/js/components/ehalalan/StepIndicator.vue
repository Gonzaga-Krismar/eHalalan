<script setup lang="ts">
import { Check } from 'lucide-vue-next';
defineProps<{ steps: string[]; current: number }>();
</script>

<template>
    <ol class="flex items-center gap-2 text-sm" aria-label="Progress">
        <li v-for="(s, i) in steps" :key="s" class="flex min-w-0 items-center gap-2" :aria-current="i === current ? 'step' : undefined">
            <span
                class="grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold"
                :class="
                    i < current
                        ? 'bg-brand-700 text-white'
                        : i === current
                          ? 'border-brand-700 text-brand-800 dark:text-brand-200 border-2'
                          : 'border-line-strong text-ink-3 border'
                "
            >
                <Check v-if="i < current" class="size-4" aria-hidden="true" /><template v-else>{{ i + 1 }}</template>
            </span>
            <span class="truncate" :class="i === current ? 'text-ink font-semibold' : 'text-ink-3'">{{ s }}</span>
            <span v-if="i < steps.length - 1" class="bg-line-strong mx-1 h-px w-5 shrink-0 sm:w-8" aria-hidden="true" />
        </li>
    </ol>
</template>
