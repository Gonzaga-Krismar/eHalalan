<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

/** 6-box code input: auto-advance, backspace, paste, numeric keyboard. */
const model = defineModel<string>({ default: '' });
const props = withDefaults(defineProps<{ length?: number; invalid?: boolean; label?: string }>(), { length: 6, label: '6-digit code' });
const boxes = ref<HTMLInputElement[]>([]);
const digits = ref<string[]>(Array.from({ length: props.length }, (_, i) => model.value[i] ?? ''));

watch(digits, (d) => (model.value = d.join('')), { deep: true });
watch(model, (v) => {
    if (v !== digits.value.join('')) digits.value = Array.from({ length: props.length }, (_, i) => v[i] ?? '');
});

const focus = (i: number) => nextTick(() => boxes.value[Math.max(0, Math.min(props.length - 1, i))]?.focus());
function onInput(i: number, e: Event) {
    const v = (e.target as HTMLInputElement).value.replace(/\D/g, '');
    if (v.length > 1) return fill(v, i);
    digits.value[i] = v;
    if (v) focus(i + 1);
}
function onKey(i: number, e: KeyboardEvent) {
    if (e.key === 'Backspace' && !digits.value[i]) focus(i - 1);
    if (e.key === 'ArrowLeft') focus(i - 1);
    if (e.key === 'ArrowRight') focus(i + 1);
}
function fill(v: string, from = 0) {
    v.slice(0, props.length - from)
        .split('')
        .forEach((c, k) => (digits.value[from + k] = c));
    focus(Math.min(props.length - 1, from + v.length));
}
function onPaste(e: ClipboardEvent) {
    e.preventDefault();
    fill((e.clipboardData?.getData('text') ?? '').replace(/\D/g, ''));
}
defineExpose({ focus: () => focus(0) });
</script>

<template>
    <div class="flex justify-between gap-2" role="group" :aria-label="label">
        <input
            v-for="(_, i) in digits"
            :key="i"
            :ref="(el) => (boxes[i] = el as HTMLInputElement)"
            :value="digits[i]"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            :aria-label="`Digit ${i + 1} of ${length}`"
            :aria-invalid="invalid || undefined"
            class="mono border-line-strong bg-surface text-ink focus:border-brand-600 focus:ring-brand-600/25 aria-invalid:border-bad-dot h-14 w-full min-w-0 rounded-xl border text-center text-2xl font-semibold focus:ring-2 focus:outline-none"
            @input="onInput(i, $event)"
            @keydown="onKey(i, $event)"
            @paste="onPaste"
            @focus="($event.target as HTMLInputElement).select()"
        />
    </div>
</template>
