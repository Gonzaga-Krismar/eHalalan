<script setup lang="ts">
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Party = {
    id: string;
    name: string;
    acronym: string | null;
    platform: string | null;
    status: string;
    candidates_count: number;
    logo_url: string | null;
};
defineProps<{ parties: Party[] }>();
const editing = ref<Party | null>(null);
const open = ref(false);
const form = useForm<{ name: string; acronym: string; platform: string; status: string; logo: File | null }>({
    name: '',
    acronym: '',
    platform: '',
    status: 'active',
    logo: null,
});
const start = (p: Party | null) => {
    editing.value = p;
    form.defaults({ name: p?.name ?? '', acronym: p?.acronym ?? '', platform: p?.platform ?? '', status: p?.status ?? 'active', logo: null }).reset();
    open.value = true;
};
const save = () =>
    form.post(editing.value ? `/admin/parties/${editing.value.id}` : '/admin/parties', {
        forceFormData: true,
        onSuccess: () => (open.value = false),
    });
</script>

<template>
    <Head title="Parties" />
    <PageHeader title="Parties" :crumbs="[{ label: 'Candidacy' }, { label: 'Parties' }]"
        ><template #actions><button class="btn-primary" @click="start(null)">Add party</button></template></PageHeader
    >
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Party</th>
                    <th class="text-right">Candidates</th>
                    <th>Status</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="p in parties" :key="p.id">
                    <td>
                        <div class="flex items-center gap-3">
                            <img v-if="p.logo_url" :src="p.logo_url" alt="" class="size-8 rounded object-contain" /><span
                                class="text-ink font-medium"
                                >{{ p.name }}</span
                            ><span v-if="p.acronym" class="text-ink-3">{{ p.acronym }}</span>
                        </div>
                    </td>
                    <td class="num text-right">{{ p.candidates_count }}</td>
                    <td><StatusPill :tone="p.status === 'active' ? 'ok' : 'mute'" :label="p.status === 'active' ? 'Accredited' : 'Inactive'" /></td>
                    <td class="text-right"><button class="btn-ghost btn-sm" @click="start(p)">Edit</button></td>
                </tr>
            </tbody>
        </table>
    </div>
    <Modal :open="open" :title="editing ? 'Edit party' : 'Add party'" @close="open = false">
        <form id="party" class="space-y-4" @submit.prevent="save">
            <div>
                <label class="label" for="pn">Name</label><input id="pn" v-model="form.name" class="input" required />
                <p v-if="form.errors.name" class="error-text">{{ form.errors.name }}</p>
            </div>
            <div><label class="label" for="pa">Acronym</label><input id="pa" v-model="form.acronym" class="input" maxlength="20" /></div>
            <div><label class="label" for="pp">Platform</label><textarea id="pp" v-model="form.platform" class="input" rows="4" /></div>
            <div v-if="editing">
                <label class="label" for="ps">Status</label
                ><select id="ps" v-model="form.status" class="input">
                    <option value="active">Accredited</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>
            <div>
                <label class="label" for="pl">Logo (PNG or JPG, up to 1 MB)</label
                ><input
                    id="pl"
                    type="file"
                    accept=".png,.jpg,.jpeg"
                    class="text-sm"
                    @change="form.logo = ($event.target as HTMLInputElement).files?.[0] ?? null"
                />
            </div>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="open = false">Cancel</button
            ><button form="party" class="btn-primary" :disabled="form.processing">Save</button></template
        >
    </Modal>
</template>
