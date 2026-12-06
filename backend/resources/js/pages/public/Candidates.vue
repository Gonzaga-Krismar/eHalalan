<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { UserRound } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: PublicLayout });
type Card = {
    id: string;
    full_name: string;
    party: string;
    party_id: string | null;
    college: string | null;
    photo_url: string | null;
    platform: string | null;
};
const props = defineProps<{
    positions: { id: string; title: string; seats: number; college: string | null; candidates: Card[] }[];
    parties: { id: string; name: string }[];
    colleges: Record<string, string>;
}>();
const tabs = computed(() => props.positions.filter((p) => p.candidates.length));
const active = ref(tabs.value[0]?.id ?? '');
const party = ref('');
const current = computed(() => tabs.value.find((p) => p.id === active.value));
const shown = computed(() =>
    (current.value?.candidates ?? []).filter((c) => !party.value || (party.value === 'independent' ? !c.party_id : c.party_id === party.value)),
);
const tabLabel = (p: { title: string; college: string | null }) => (p.college ? `${p.title}, ${p.college}` : p.title);
</script>

<template>
    <Head title="Candidates" />
    <h1 class="mb-4 text-xl font-semibold md:text-2xl">Candidates</h1>
    <div v-if="tabs.length">
        <div class="-mx-4 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Positions">
            <div class="flex w-max gap-2">
                <button
                    v-for="p in tabs"
                    :key="p.id"
                    role="tab"
                    :aria-selected="active === p.id"
                    class="chip min-h-11 whitespace-nowrap"
                    :class="active === p.id && 'chip-active'"
                    @click="active = p.id"
                >
                    {{ tabLabel(p) }}
                </button>
            </div>
        </div>
        <div class="mt-4 max-w-xs">
            <label class="label" for="party">Party</label>
            <select id="party" v-model="party" class="input">
                <option value="">All</option>
                <option v-for="pt in parties" :key="pt.id" :value="pt.id">{{ pt.name }}</option>
                <option value="independent">Independent</option>
            </select>
        </div>
        <p v-if="current" class="text-ink-3 mt-4 text-sm">{{ tabLabel(current) }} · vote for {{ current.seats }}</p>
        <ul class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="tabpanel">
            <li v-for="c in shown" :key="c.id">
                <Link :href="`/candidates/${c.id}`" class="card hover:border-brand-600 flex gap-4 p-4">
                    <img v-if="c.photo_url" :src="c.photo_url" :alt="`Photo of ${c.full_name}`" class="size-16 shrink-0 rounded-lg object-cover" />
                    <div v-else class="bg-mute-bg text-ink-3 grid size-16 shrink-0 place-items-center rounded-lg">
                        <UserRound class="size-7" aria-hidden="true" />
                    </div>
                    <div class="min-w-0">
                        <p class="text-ink text-[17px] font-semibold">{{ c.full_name }}</p>
                        <p class="text-ink-3 text-sm">{{ c.party }} · {{ c.college }}</p>
                        <p class="link mt-1.5 text-sm">Plan of action</p>
                    </div>
                </Link>
            </li>
            <li v-if="!shown.length" class="text-ink-3 text-sm">No candidates match this filter.</li>
        </ul>
    </div>
    <div v-else class="card text-ink-3 px-6 py-12 text-center">The official list of qualified candidates has not been published yet.</div>
</template>
