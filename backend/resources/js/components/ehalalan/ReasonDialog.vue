<script setup lang="ts">
import { ref, watch } from 'vue';
import Modal from './Modal.vue';

/** Confirmation for destructive or result-affecting actions. With requireReason, a written reason is mandatory. */
const props = withDefaults(
    defineProps<{
        open: boolean;
        title: string;
        description?: string;
        confirmLabel?: string;
        danger?: boolean;
        requireReason?: boolean;
        reasonLabel?: string;
        busy?: boolean;
        error?: string;
    }>(),
    { confirmLabel: 'Confirm', requireReason: true, reasonLabel: 'Reason (saved in the audit log)' },
);
const emit = defineEmits<{ close: []; confirm: [reason: string] }>();
const reason = ref('');
watch(
    () => props.open,
    (o) => o && (reason.value = ''),
);
const submit = () => (!props.requireReason || reason.value.trim().length >= 5) && emit('confirm', reason.value.trim());
</script>

<template>
    <Modal :open="open" :title="title" :description="description" @close="emit('close')">
        <form id="reason-form" class="space-y-4" @submit.prevent="submit">
            <slot />
            <div v-if="requireReason">
                <label class="label" for="reason">{{ reasonLabel }}</label>
                <textarea
                    id="reason"
                    v-model="reason"
                    class="input"
                    rows="3"
                    required
                    minlength="5"
                    maxlength="500"
                    placeholder="e.g. Campus internet link down at the polling place"
                />
                <p class="hint">At least 5 characters.</p>
            </div>
            <p v-if="error" class="error-text" role="alert">{{ error }}</p>
        </form>
        <template #footer>
            <button type="button" class="btn-secondary" @click="emit('close')">Cancel</button>
            <button
                type="submit"
                form="reason-form"
                :class="danger ? 'btn-danger' : 'btn-primary'"
                :disabled="busy || (requireReason && reason.trim().length < 5)"
            >
                {{ confirmLabel }}
            </button>
        </template>
    </Modal>
</template>
