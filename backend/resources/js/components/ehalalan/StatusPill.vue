<script setup lang="ts">
import { computed } from 'vue';

export type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'mute';
const props = withDefaults(defineProps<{ tone?: Tone; label?: string; dot?: boolean; size?: 'sm' | 'md' }>(), {
    tone: 'mute',
    dot: true,
    size: 'sm',
});
const cls = computed(
    () =>
        ({
            ok: 'bg-ok-bg text-ok-fg',
            info: 'bg-info-bg text-info-fg',
            warn: 'bg-warn-bg text-warn-fg',
            bad: 'bg-bad-bg text-bad-fg',
            mute: 'bg-mute-bg text-mute-fg',
        })[props.tone],
);
const dotCls = computed(() => ({ ok: 'bg-ok-dot', info: 'bg-info-dot', warn: 'bg-warn-dot', bad: 'bg-bad-dot', mute: 'bg-mute-dot' })[props.tone]);
</script>

<template>
    <span
        :class="[cls, size === 'md' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-[13px]']"
        class="inline-flex max-w-full items-center gap-1.5 rounded-full leading-5 font-medium"
    >
        <span v-if="dot" :class="dotCls" class="size-1.5 shrink-0 rounded-full" aria-hidden="true" />
        <span class="inline-flex min-w-0 items-center gap-1 [&>svg]:shrink-0"
            ><slot>{{ label }}</slot></span
        >
    </span>
</template>
