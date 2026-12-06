<script setup lang="ts">
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDateTime } from '@/lib/format';
import { Head, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type U = {
    id: string;
    full_name: string;
    email: string;
    title: string | null;
    college: string | null;
    polling_place: string | null;
    party_id: string | null;
    is_active: boolean;
    role: string | null;
    last_login_at: string | null;
};
const props = defineProps<{
    users: U[];
    roles: { value: string; label: string; scoped: boolean }[];
    colleges: { code: string; name: string }[];
    parties: { id: string; name: string }[];
}>();
const editing = ref<U | null>(null);
const open = ref(false);
const form = useForm({
    full_name: '',
    email: '',
    title: '',
    role: 'elecom_officer',
    college: '',
    polling_place: '',
    party_id: '',
    is_active: true as boolean,
    password: '',
});
const start = (u: U | null) => {
    editing.value = u;
    form.defaults({
        full_name: u?.full_name ?? '',
        email: u?.email ?? '',
        title: u?.title ?? '',
        role: u?.role ?? 'elecom_officer',
        college: u?.college ?? '',
        polling_place: u?.polling_place ?? '',
        party_id: u?.party_id ?? '',
        is_active: (u?.is_active ?? true) as boolean,
        password: '',
    }).reset();
    form.clearErrors();
    open.value = true;
};
const roleLabel = (v: string | null) => props.roles.find((r) => r.value === v)?.label ?? '—';
const scoped = computed(() => props.roles.find((r) => r.value === form.role)?.scoped);
const save = () => {
    const opts = { onSuccess: () => (open.value = false), preserveScroll: true };
    form.transform((d) => ({ ...d, college: d.college || null, party_id: d.party_id || null, password: d.password || null }));
    if (editing.value) form.put(`/admin/users/${editing.value.id}`, opts);
    else form.post('/admin/users', opts);
};
</script>

<template>
    <Head title="Users and roles" />
    <PageHeader
        title="Users and roles"
        description="Staff accounts. Every account signs in with a password and an emailed code. No role can see how anyone voted."
        :crumbs="[{ label: 'System' }, { label: 'Users and roles' }]"
    >
        <template #actions><button class="btn-primary" @click="start(null)">Add staff account</button></template>
    </PageHeader>
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Scope</th>
                    <th>Last sign-in</th>
                    <th>Status</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="u in users" :key="u.id">
                    <td>
                        <p class="text-ink font-medium">{{ u.full_name }}</p>
                        <p class="text-ink-3 text-[13px]">{{ u.email }}</p>
                    </td>
                    <td>
                        {{ roleLabel(u.role) }}
                        <p v-if="u.title" class="text-ink-3 text-[12px]">{{ u.title }}</p>
                    </td>
                    <td>{{ u.college ?? (u.party_id ? parties.find((p) => p.id === u.party_id)?.name : 'All') }}</td>
                    <td>{{ fmtDateTime(u.last_login_at) }}</td>
                    <td><StatusPill :tone="u.is_active ? 'ok' : 'mute'" :label="u.is_active ? 'Active' : 'Disabled'" /></td>
                    <td class="text-right"><button class="btn-ghost btn-sm" @click="start(u)">Edit</button></td>
                </tr>
            </tbody>
        </table>
    </div>
    <Modal :open="open" :title="editing ? 'Edit staff account' : 'Add staff account'" @close="open = false">
        <form id="u" class="space-y-4" @submit.prevent="save">
            <div class="grid gap-3 sm:grid-cols-2">
                <div><label class="label" for="un">Full name</label><input id="un" v-model="form.full_name" class="input" required /></div>
                <div>
                    <label class="label" for="ue">Email</label><input id="ue" v-model="form.email" type="email" class="input" required />
                    <p v-if="form.errors.email" class="error-text">{{ form.errors.email }}</p>
                </div>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
                <div>
                    <label class="label" for="ur">Role</label
                    ><select id="ur" v-model="form.role" class="input">
                        <option v-for="r in roles" :key="r.value" :value="r.value">{{ r.label }}</option>
                    </select>
                </div>
                <div>
                    <label class="label" for="ut">Title (shown in the audit log)</label
                    ><input id="ut" v-model="form.title" class="input" placeholder="e.g. Chief Commissioner" />
                </div>
            </div>
            <div v-if="scoped" class="grid gap-3 sm:grid-cols-2">
                <div>
                    <label class="label" for="uc">College</label
                    ><select id="uc" v-model="form.college" class="input" required>
                        <option value="" disabled>Choose…</option>
                        <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }} · {{ c.name }}</option>
                    </select>
                </div>
                <div><label class="label" for="up">Polling place</label><input id="up" v-model="form.polling_place" class="input" /></div>
            </div>
            <div v-if="form.role === 'party_rep'">
                <label class="label" for="upa">Party</label
                ><select id="upa" v-model="form.party_id" class="input" required>
                    <option value="" disabled>Choose…</option>
                    <option v-for="p in parties" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
            </div>
            <div>
                <label class="label" for="upw">{{ editing ? 'New password (leave blank to keep)' : 'Temporary password' }}</label
                ><input id="upw" v-model="form.password" type="password" class="input" autocomplete="new-password" :required="!editing" />
                <p class="hint">At least 12 characters with upper and lower case and a number.</p>
                <p v-if="form.errors.password" class="error-text">{{ form.errors.password }}</p>
            </div>
            <label class="flex items-center gap-2 text-sm"><input v-model="form.is_active" type="checkbox" class="accent-brand-700" />Active</label>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="open = false">Cancel</button
            ><button form="u" class="btn-primary" :disabled="form.processing">Save</button></template
        >
    </Modal>
</template>
