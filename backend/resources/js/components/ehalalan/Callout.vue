<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Info, Lock, XCircle } from 'lucide-vue-next';
withDefaults(defineProps<{ tone?: 'info' | 'warn' | 'bad' | 'ok' | 'lock'; title?: string }>(), { tone: 'info' });
</script>

<template>
    <div
        class="flex gap-3 rounded-xl border px-4 py-3 text-sm"
        :class="
            {
                info: 'border-info-dot/25 bg-info-bg text-info-fg',
                warn: 'border-warn-dot/30 bg-warn-bg text-warn-fg',
                bad: 'border-bad-dot/30 bg-bad-bg text-bad-fg',
                ok: 'border-ok-dot/25 bg-ok-bg text-ok-fg',
                lock: 'border-line-strong bg-mute-bg text-ink-2',
            }[tone]
        "
        :role="tone === 'bad' ? 'alert' : undefined"
    >
        <component
            :is="{ info: Info, warn: AlertTriangle, bad: XCircle, ok: CheckCircle2, lock: Lock }[tone]"
            class="mt-0.5 size-[18px] shrink-0"
            aria-hidden="true"
        />
        <div class="min-w-0 flex-1">
            <p v-if="title" class="font-semibold">{{ title }}</p>
            <div :class="title ? 'mt-0.5 opacity-90' : ''"><slot /></div>
        </div>
    </div>
</template>
