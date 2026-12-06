<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, router } from '@inertiajs/vue3';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Candidate = {
    id: string;
    full_name: string;
    party: string;
    party_acronym: string | null;
    photo_url: string | null;
    platform: string | null;
};
type Position = {
    id: string;
    title: string;
    seats: number;
    max_votes: number;
    college: string | null;
    candidates: Candidate[];
};
const props = defineProps<{
    election: { id: string; name: string; scope: string; college: string | null };
    colleges: { code: string; name: string }[];
    selectedCollege: string | null;
    positions: Position[];
}>();

const college = ref(props.selectedCollege ?? '');
const positionIndex = ref(0);
const view = ref<'voter' | 'all'>('voter');
const position = computed(() => props.positions[positionIndex.value]);
const collegeName = computed(() => props.colleges.find((item) => item.code === props.selectedCollege)?.name ?? props.selectedCollege);

function changeCollege() {
    router.get(`/admin/elections/${props.election.id}/preview`, { college: college.value || undefined }, { preserveScroll: true });
}

function selectPosition(index: number) {
    positionIndex.value = index;
    view.value = 'voter';
}
</script>

<template>
    <Head :title="`Ballot preview · ${election.name}`" />
    <PageHeader
        title="Ballot preview"
        :crumbs="[{ label: 'Info' }, { label: 'Elections', href: '/admin/elections' }, { label: election.name, href: `/admin/elections/${election.id}` }, { label: 'Preview' }]"
    />

    <Callout tone="info" title="Read-only preview">
        Review the positions and qualified candidates shown to voters. This preview does not submit or store a ballot.
    </Callout>

    <div class="mt-5 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside class="card card-pad h-fit space-y-4">
            <div>
                <p class="text-ink-3 text-xs font-semibold tracking-wide uppercase">Election</p>
                <p class="text-ink mt-1 font-semibold">{{ election.name }}</p>
            </div>

            <div v-if="election.scope === 'university' && colleges.length > 1">
                <label class="label" for="preview-college">College ballot</label>
                <div class="flex gap-2">
                    <select id="preview-college" v-model="college" class="input min-w-0 flex-1">
                        <option v-for="item in colleges" :key="item.code" :value="item.code">{{ item.name }}</option>
                    </select>
                    <button class="btn-secondary" type="button" @click="changeCollege">Change</button>
                </div>
            </div>
            <div v-else-if="collegeName">
                <p class="text-ink-3 text-xs font-semibold tracking-wide uppercase">College ballot</p>
                <p class="text-ink mt-1">{{ collegeName }}</p>
            </div>

            <nav v-if="positions.length" aria-label="Ballot positions" class="border-line space-y-1 border-t pt-3">
                <p class="text-ink-3 mb-2 text-xs font-semibold tracking-wide uppercase">Positions</p>
                <button
                    v-for="(item, index) in positions"
                    :key="item.id"
                    type="button"
                    class="w-full rounded-lg px-3 py-2 text-left text-sm"
                    :class="view === 'voter' && positionIndex === index ? 'bg-brand-50 text-brand-900 font-semibold' : 'hover:bg-surface-2 text-ink-2'"
                    :aria-current="view === 'voter' && positionIndex === index ? 'step' : undefined"
                    @click="selectPosition(index)"
                >
                    <span class="text-ink-3 mr-2">{{ index + 1 }}.</span>{{ item.title }}
                </button>
            </nav>
        </aside>

        <section class="min-w-0">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p class="text-ink-3 text-sm">{{ election.name }}<template v-if="collegeName"> · {{ collegeName }}</template></p>
                    <h2 class="text-ink text-xl font-semibold">{{ view === 'voter' ? 'As voters see it' : 'All names' }}</h2>
                </div>
                <div class="bg-surface-2 inline-flex rounded-lg p-1" role="group" aria-label="Preview view">
                    <button type="button" class="chip" :class="view === 'voter' && 'chip-active'" :aria-pressed="view === 'voter'" @click="view = 'voter'">
                        As voters see it
                    </button>
                    <button type="button" class="chip" :class="view === 'all' && 'chip-active'" :aria-pressed="view === 'all'" @click="view = 'all'">
                        All names
                    </button>
                </div>
            </div>

            <EmptyState
                v-if="!positions.length"
                title="No ballot positions yet"
                text="Add positions to this election before reviewing its ballot."
            />

            <template v-else-if="view === 'voter' && position">
                <div class="card card-pad">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p class="text-ink-3 text-sm">Position {{ positionIndex + 1 }} of {{ positions.length }}</p>
                            <h3 class="text-ink mt-1 text-2xl font-semibold">{{ position.title }}</h3>
                            <p class="text-ink-3 mt-1 text-sm">
                                Vote for up to {{ position.max_votes }} · {{ position.seats }} {{ position.seats === 1 ? 'seat' : 'seats' }}
                            </p>
                        </div>
                        <span v-if="position.college" class="chip">{{ position.college }}</span>
                        <span v-else class="chip">University-wide</span>
                    </div>

                    <ul v-if="position.candidates.length" class="mt-5 space-y-2">
                        <li v-for="candidate in position.candidates" :key="candidate.id" class="bg-surface rounded-xl border border-line p-4">
                            <div class="flex items-start gap-3">
                                <img
                                    v-if="candidate.photo_url"
                                    :src="candidate.photo_url"
                                    :alt="`Photo of ${candidate.full_name}`"
                                    class="size-14 shrink-0 rounded-lg object-cover"
                                />
                                <div v-else class="bg-mute-bg text-ink-3 grid size-14 shrink-0 place-items-center rounded-lg font-semibold">
                                    {{ candidate.full_name.split(' ').map((part) => part[0]).slice(0, 2).join('') }}
                                </div>
                                <div class="min-w-0">
                                    <p class="text-ink font-semibold">{{ candidate.full_name }}</p>
                                    <p class="text-ink-3 text-sm">{{ candidate.party_acronym ? `${candidate.party} · ${candidate.party_acronym}` : candidate.party }}</p>
                                    <p v-if="candidate.platform" class="text-ink-2 mt-2 line-clamp-3 whitespace-pre-line text-sm">{{ candidate.platform }}</p>
                                </div>
                            </div>
                        </li>
                    </ul>
                    <EmptyState v-else title="No qualified candidates" text="There are no qualified candidates for this position yet." />
                </div>

                <div class="mt-4 flex justify-between gap-3">
                    <button v-if="positionIndex > 0" class="btn-secondary" type="button" @click="positionIndex--">
                        <ChevronLeft class="size-4" />Previous position
                    </button>
                    <span v-else />
                    <button v-if="positionIndex < positions.length - 1" class="btn-secondary" type="button" @click="positionIndex++">
                        Next position<ChevronRight class="size-4" />
                    </button>
                </div>
            </template>

            <div v-else class="space-y-4">
                <section v-for="(item, index) in positions" :key="item.id" class="card card-pad">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 class="text-ink text-lg font-semibold">{{ index + 1 }}. {{ item.title }}</h3>
                        <span class="text-ink-3 text-sm">{{ item.college ?? 'University-wide' }} · up to {{ item.max_votes }} choices</span>
                    </div>
                    <ul v-if="item.candidates.length" class="divide-line mt-3 divide-y">
                        <li v-for="candidate in item.candidates" :key="candidate.id" class="flex flex-wrap justify-between gap-2 py-2 text-sm">
                            <span class="text-ink font-medium">{{ candidate.full_name }}</span>
                            <span class="text-ink-3">{{ candidate.party }}</span>
                        </li>
                    </ul>
                    <p v-else class="text-ink-3 mt-3 text-sm">No qualified candidates.</p>
                </section>
            </div>
        </section>
    </div>
</template>
