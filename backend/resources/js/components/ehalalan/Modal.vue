<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { nextTick, ref, watch } from 'vue';

/** Native <dialog>: focus trap, Esc to close, and inert background for free. variant=sheet slides in from the right. */
const props = withDefaults(defineProps<{ open: boolean; title: string; description?: string; variant?: 'dialog' | 'sheet'; wide?: boolean }>(), {
    variant: 'dialog',
});
const emit = defineEmits<{ close: [] }>();
const el = ref<HTMLDialogElement | null>(null);

watch(
    () => props.open,
    async (o) => {
        await nextTick();
        if (!el.value) return;
        if (o && !el.value.open) el.value.showModal();
        if (!o && el.value.open) el.value.close();
    },
    { immediate: true },
);
</script>

<template>
    <dialog
        ref="el"
        :aria-label="title"
        class="border-line bg-surface text-ink shadow-overlay m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border p-0 backdrop:bg-black/45 open:flex open:flex-col"
        :class="[variant === 'sheet' ? 'sheet' : '', wide ? 'max-w-2xl' : 'max-w-lg']"
        @close="emit('close')"
        @cancel.prevent="emit('close')"
    >
        <div class="border-line flex items-start justify-between gap-4 border-b px-5 py-4">
            <div>
                <h2 class="text-lg font-semibold">{{ title }}</h2>
                <p v-if="description" class="text-ink-3 mt-0.5 text-sm">{{ description }}</p>
            </div>
            <button
                type="button"
                class="text-ink-3 hover:bg-mute-bg -mr-1 grid size-9 place-items-center rounded-lg"
                aria-label="Close"
                @click="emit('close')"
            >
                <X class="size-5" />
            </button>
        </div>
        <div class="flex-1 overflow-y-auto px-5 py-4"><slot /></div>
        <div v-if="$slots.footer" class="border-line bg-surface-2 flex flex-wrap justify-end gap-2 border-t px-5 py-3"><slot name="footer" /></div>
    </dialog>
</template>

<style scoped>
dialog.sheet {
    margin: 0 0 0 auto;
    height: 100dvh;
    max-height: 100dvh;
    width: min(100%, 34rem);
    max-width: 34rem;
    border-radius: 0;
    border-width: 0 0 0 1px;
}
</style>
