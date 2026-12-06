<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';

defineOptions({ layout: AdminLayout });
const { staff } = useShared();
const form = useForm({ current_password: '', password: '', password_confirmation: '' });
</script>

<template>
    <Head title="My account" />
    <PageHeader title="My account" :description="`${staff?.full_name} · ${staff?.email}`" />
    <form class="card card-pad max-w-md space-y-4" @submit.prevent="form.put('/admin/account/password', { onSuccess: () => form.reset() })">
        <h2 class="font-semibold">Change password</h2>
        <div>
            <label class="label" for="cp">Current password</label
            ><input id="cp" v-model="form.current_password" type="password" class="input" autocomplete="current-password" required />
            <p v-if="form.errors.current_password" class="error-text">{{ form.errors.current_password }}</p>
        </div>
        <div>
            <label class="label" for="np">New password</label
            ><input id="np" v-model="form.password" type="password" class="input" autocomplete="new-password" required />
            <p class="hint">At least 12 characters with upper and lower case and a number.</p>
            <p v-if="form.errors.password" class="error-text">{{ form.errors.password }}</p>
        </div>
        <div>
            <label class="label" for="pc">Confirm new password</label
            ><input id="pc" v-model="form.password_confirmation" type="password" class="input" autocomplete="new-password" required />
        </div>
        <button class="btn-primary" :disabled="form.processing">Update password</button>
    </form>
</template>
