<script setup lang="ts">
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { electionTone } from '@/components/ehalalan/status';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate, fmtNumber } from '@/lib/format';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';

defineOptions({ layout: AdminLayout });
type C = { id: string; code: string; name: string; polling_place: string | null };
defineProps<{
    elections: {
        id: string;
        name: string;
        status: string;
        is_mock: boolean;
        start_at: string;
        positions_count: number;
        participations_count: number;
    }[];
    colleges: C[];
}>();
const creating = ref(false);
const { can } = useShared();
const form = useForm({
    name: '',
    scope: 'university',
    college: '',
    start_at: '',
    end_at: '',
    onsite_end_at: '',
    online_enabled: true,
    onsite_enabled: true,
    electronic_ballot_enabled: true,
    is_mock: false,
});
const college = useForm({ code: '', name: '', polling_place: '' });
const editCollege = (c: C) => {
    const name = prompt(`Name for ${c.code}`, c.name);
    if (name) router.put(`/admin/colleges/${c.id}`, { name, polling_place: c.polling_place }, { preserveScroll: true });
};
</script>

<template>
    <Head title="Elections" />
    <PageHeader title="Elections and positions" :crumbs="[{ label: 'Info' }, { label: 'Elections' }]"
        ><template #actions><button class="btn-primary" @click="creating = true">New election</button></template></PageHeader
    >
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Election</th>
                    <th>Voting day</th>
                    <th class="text-right">Positions</th>
                    <th class="text-right">Voted</th>
                    <th>Status</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="e in elections" :key="e.id">
                    <td class="text-ink font-medium">{{ e.name }} <StatusPill v-if="e.is_mock" tone="warn" label="Mock" /></td>
                    <td>{{ fmtDate(e.start_at, { month: 'short', day: 'numeric', year: 'numeric' }) }}</td>
                    <td class="num text-right">{{ e.positions_count }}</td>
                    <td class="num text-right">{{ fmtNumber(e.participations_count) }}</td>
                    <td><StatusPill :tone="electionTone[e.status]" :label="e.status" /></td>
                    <td class="text-right">
                        <Link v-if="can('voting.view')" :href="`/admin/elections/${e.id}/preview`" class="btn-ghost btn-sm">Preview</Link>
                        <Link :href="`/admin/elections/${e.id}`" class="btn-ghost btn-sm">Edit</Link>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
    <section class="mt-6 grid gap-5 xl:grid-cols-[1fr_360px]">
        <div class="table-wrap self-start">
            <table class="table">
                <thead>
                    <tr>
                        <th>Code</th>
                        <th>College</th>
                        <th>Polling place</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="c in colleges" :key="c.id">
                        <td class="mono font-medium">{{ c.code }}</td>
                        <td>{{ c.name }}</td>
                        <td>{{ c.polling_place }}</td>
                        <td class="text-right"><button class="btn-ghost btn-sm" @click="editCollege(c)">Rename</button></td>
                    </tr>
                </tbody>
            </table>
        </div>
        <form class="card card-pad space-y-3 self-start" @submit.prevent="college.post('/admin/colleges', { onSuccess: () => college.reset() })">
            <h2 class="font-semibold">Add a college</h2>
            <input v-model="college.code" class="input mono uppercase" placeholder="Code, e.g. CISC" aria-label="College code" required />
            <input v-model="college.name" class="input" placeholder="Full name" aria-label="College name" required />
            <input v-model="college.polling_place" class="input" placeholder="Polling place" aria-label="Polling place" />
            <p v-if="college.errors.code" class="error-text">{{ college.errors.code }}</p>
            <button class="btn-secondary w-full" :disabled="college.processing">Add college</button>
        </form>
    </section>
    <Modal :open="creating" title="New election" @close="creating = false">
        <form id="ne" class="space-y-4" @submit.prevent="form.post('/admin/elections')">
            <div>
                <label class="label" for="en">Name</label><input id="en" v-model="form.name" class="input" placeholder="HALALAN 2028" required />
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="label" for="es">Scope</label
                    ><select id="es" v-model="form.scope" class="input">
                        <option value="university">University-wide</option>
                        <option value="college">One college</option>
                    </select>
                </div>
                <div v-if="form.scope === 'college'">
                    <label class="label" for="ec">College</label
                    ><select id="ec" v-model="form.college" class="input">
                        <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }}</option>
                    </select>
                </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="label" for="st">Voting opens</label
                    ><input id="st" v-model="form.start_at" type="datetime-local" class="input" required />
                </div>
                <div>
                    <label class="label" for="et">Voting closes</label
                    ><input id="et" v-model="form.end_at" type="datetime-local" class="input" required />
                </div>
            </div>
            <div class="space-y-2 text-sm">
                <label class="flex items-center gap-2"
                    ><input v-model="form.online_enabled" type="checkbox" class="accent-brand-700" />Online voting</label
                >
                <label class="flex items-center gap-2"
                    ><input v-model="form.onsite_enabled" type="checkbox" class="accent-brand-700" />On-site kiosks</label
                >
                <label class="flex items-center gap-2"
                    ><input v-model="form.electronic_ballot_enabled" type="checkbox" class="accent-brand-700" />Electronic ballot (untick for paper /
                    ZipGrade mode)</label
                >
                <label class="flex items-center gap-2"
                    ><input v-model="form.is_mock" type="checkbox" class="accent-brand-700" />Mock election (test)</label
                >
            </div>
            <p v-if="Object.keys(form.errors).length" class="error-text">{{ Object.values(form.errors)[0] }}</p>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="creating = false">Cancel</button
            ><button form="ne" class="btn-primary" :disabled="form.processing">Create</button></template
        >
    </Modal>
</template>
