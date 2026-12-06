<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtNumber } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });

type Officer = { id: string; name: string; title: string };
type Place = {
    code: string;
    college_name: string;
    place: string;
    officers: Officer[];
    kiosks: string[];
    voters: number;
};
type Candidate = { id: string; name: string; title: string; college: string | null };

const props = defineProps<{
    places: Place[];
    assigned: number;
    candidates: Candidate[];
}>();
const selected = ref<Place | null>(null);
const removing = ref<Officer | null>(null);
const form = useForm({ user_id: '' });
const missing = computed(() => props.places.filter((place) => !place.officers.length));
const staffed = computed(() => props.places.filter((place) => place.officers.length));
const options = computed(() =>
    selected.value
        ? props.candidates.filter(
              (candidate) =>
                  (!candidate.college || candidate.college === selected.value?.code) &&
                  !selected.value?.officers.some((officer) => officer.id === candidate.id),
          )
        : [],
);

const open = (place: Place) => {
    selected.value = place;
    removing.value = null;
    form.reset();
    form.clearErrors();
};
const assign = () => {
    if (!selected.value) return;
    form.post(`/admin/voting/polling-places/${selected.value.code}/officers`, {
        preserveScroll: true,
        onSuccess: () => form.reset(),
    });
};
const remove = () => {
    if (!selected.value || !removing.value) return;
    router.delete(`/admin/voting/polling-places/${selected.value.code}/officers/${removing.value.id}`, {
        preserveScroll: true,
        onSuccess: () => {
            removing.value = null;
        },
    });
};
</script>

<template>
    <Head title="Polling places" />
    <PageHeader
        title="Polling places"
        description="Each college needs an assigned polling officer before voting opens. Registered kiosks and eligible voter counts are shown for planning."
        :crumbs="[{ label: 'Voting' }, { label: 'Polling places' }]"
    >
        <template #chip><StatusPill :tone="missing.length ? 'warn' : 'ok'" :label="missing.length ? `${missing.length} need an officer` : 'All places staffed'" /></template>
    </PageHeader>

    <div class="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 class="text-2xl font-semibold">{{ missing.length ? `${missing.length} ${missing.length === 1 ? 'place needs' : 'places need'} an officer` : 'Every place has an officer' }}</h2>
        <p class="text-ink-3">{{ assigned }} of {{ places.length }} polling places staffed</p>
    </div>

    <div class="max-w-6xl space-y-6">
        <section v-if="missing.length" aria-labelledby="needs-officer">
            <h3 id="needs-officer" class="mb-2 flex items-center gap-2 font-semibold text-wait-fg">Needs an officer ({{ missing.length }})</h3>
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>Place</th><th>Officers</th><th>Kiosks</th><th class="text-right">Eligible voters</th><th /></tr></thead>
                    <tbody>
                        <tr v-for="place in missing" :key="place.code">
                            <td><p class="font-medium">{{ place.place }}</p><p class="text-ink-3 text-xs">{{ place.college_name }} · {{ place.code }}</p></td>
                            <td class="text-wait-fg">No officer assigned</td>
                            <td>{{ place.kiosks.length ? place.kiosks.join(', ') : 'Set up on voting day' }}</td>
                            <td class="text-right tabular">{{ fmtNumber(place.voters) }}</td>
                            <td class="text-right"><button class="btn-secondary btn-sm" @click="open(place)">Assign</button></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <section v-if="staffed.length" aria-labelledby="staffed-places">
            <h3 id="staffed-places" class="mb-2 font-semibold">Has an officer ({{ staffed.length }})</h3>
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>Place</th><th>Officers</th><th>Kiosks</th><th class="text-right">Eligible voters</th><th /></tr></thead>
                    <tbody>
                        <tr v-for="place in staffed" :key="place.code">
                            <td><p class="font-medium">{{ place.place }}</p><p class="text-ink-3 text-xs">{{ place.college_name }} · {{ place.code }}</p></td>
                            <td>{{ place.officers.map((officer) => officer.name).join(', ') }}</td>
                            <td>{{ place.kiosks.length ? place.kiosks.join(', ') : 'Set up on voting day' }}</td>
                            <td class="text-right tabular">{{ fmtNumber(place.voters) }}</td>
                            <td class="text-right"><button class="btn-secondary btn-sm" @click="open(place)">Change</button></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <EmptyState v-if="!places.length" title="No polling places yet" text="Add colleges and their polling-place details before assigning officers." />
    </div>

    <Modal v-if="selected" :open="true" :title="selected.place" :description="`${selected.college_name} · ${fmtNumber(selected.voters)} eligible voters`" @close="selected = null">
        <h3 class="font-semibold">Officers</h3>
        <ul v-if="selected.officers.length" class="divide-y divide-line">
            <li v-for="officer in selected.officers" :key="officer.id" class="flex min-h-12 items-center justify-between gap-3">
                <span><span class="font-medium">{{ officer.name }}</span><span class="text-ink-3 ml-2 text-sm">{{ officer.title }}</span></span>
                <button class="btn-ghost btn-sm text-bad-fg" :aria-label="`Remove ${officer.name} from ${selected.place}`" @click="removing = officer">Remove</button>
            </li>
        </ul>
        <p v-else class="text-wait-fg py-2">Nobody is assigned yet.</p>

        <div v-if="removing" role="alert" class="bg-wait-bg text-wait-fg mt-3 rounded-lg p-4">
            <p class="font-semibold">Remove {{ removing.name }} from this polling place?</p>
            <p v-if="selected.officers.length === 1" class="text-sm">This place will then have no assigned officer.</p>
            <div class="mt-3 flex gap-2">
                <button class="btn-secondary" @click="removing = null">Keep officer</button>
                <button class="btn-primary" @click="remove">Remove officer</button>
            </div>
        </div>
        <form v-else class="mt-4 space-y-3 border-t border-line pt-4" @submit.prevent="assign">
            <div>
                <label class="label" for="officer">Add an officer</label>
                <select id="officer" v-model="form.user_id" class="input" required>
                    <option value="">Choose an active polling officer</option>
                    <option v-for="candidate in options" :key="candidate.id" :value="candidate.id">{{ candidate.name }} · {{ candidate.title }}</option>
                </select>
                <p v-if="form.errors.user_id" class="error-text">{{ form.errors.user_id }}</p>
                <p v-if="!options.length" class="hint">No unassigned polling officers are available. Create an active polling-officer account or remove one from another place first.</p>
                <p class="hint">Officers are limited to the college assigned to their account. Candidates, party representatives, and system administrators cannot be assigned.</p>
            </div>
            <button class="btn-primary w-full" :disabled="form.processing || !form.user_id">Assign officer</button>
        </form>
    </Modal>
</template>
