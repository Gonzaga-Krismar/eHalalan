<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
defineProps<{ title: string; text?: string }>();
</script>

<template>
    <div class="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div class="bg-mute-bg text-ink-3 mb-3 grid size-12 place-items-center rounded-full">
            <slot name="icon"><Inbox class="size-6" aria-hidden="true" /></slot>
        </div>
        <p class="text-ink font-semibold">{{ title }}</p>
        <p v-if="text" class="text-ink-3 mt-1 max-w-sm text-sm">{{ text }}</p>
        <div class="mt-4"><slot /></div>
    </div>
</template>
