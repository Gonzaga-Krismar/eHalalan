<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { fmtNumber } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';

defineOptions({ layout: AdminLayout });
type Entry = {
    id: string;
    polling_place: string;
    position_id: string;
    candidate_id: string | null;
    votes: number;
    encoder: { id: string; full_name: string } | null;
    verifier: { full_name: string } | null;
    verified_at: string | null;
};
const props = defineProps<{
    colleges: { code: string; name: string }[];
    place: string | null;
    positions: { id: string; title: string; college: string | null; seats: number; qualified_candidates: { id: string; full_name: string }[] }[];
    entries: Entry[];
    electronicMode: boolean;
    votingClosed: boolean;
}>();
const { staff } = useShared();
const place = ref(props.place ?? props.colleges[0]?.code ?? '');
watch(place, (p) => router.get('/admin/tally/paper', { place: p }, { preserveState: true }));
const visible = computed(() => props.positions.filter((p) => !p.college || p.college === place.value));
const posId = ref(visible.value[0]?.id ?? '');
const pos = computed(() => props.positions.find((p) => p.id === posId.value));
const form = useForm<{ polling_place: string; position_id: string; rows: { candidate_id: string | null; votes: number }[] }>({
    polling_place: '',
    position_id: '',
    rows: [],
});
const votes = ref<Record<string, number>>({});
const save = () => {
    form.polling_place = place.value;
    form.position_id = posId.value;
    form.rows = [
        ...(pos.value?.qualified_candidates ?? []).map((c) => ({ candidate_id: c.id, votes: Number(votes.value[c.id] ?? 0) })),
        { candidate_id: null, votes: Number(votes.value.blank ?? 0) },
    ];
    form.post('/admin/tally/paper', { preserveScroll: true });
};
const groups = computed(() => {
    const m: Record<string, Entry[]> = {};
    for (const e of props.entries) (m[`${e.polling_place}|${e.position_id}`] ??= []).push(e);
    return Object.entries(m).map(([k, list]) => ({
        key: k,
        place: list[0].polling_place,
        position: props.positions.find((p) => p.id === list[0].position_id)?.title,
        list,
        total: list.reduce((a, b) => a + b.votes, 0),
        encoder: list[0].encoder,
        verified: list[0].verifier,
    }));
});
const verify = (placeCode: string, positionId: string) =>
    router.post('/admin/tally/paper/verify', { polling_place: placeCode, position_id: positionId }, { preserveScroll: true });
</script>

<template>
    <Head title="Paper tallies" />
    <PageHeader
        title="Paper / ZipGrade tallies"
        description="For polling places that used paper ballots. One officer encodes, a different officer verifies. Only verified tallies count."
        :crumbs="[{ label: 'Tally' }, { label: 'Paper tallies' }]"
    />
    <Callout v-if="!votingClosed" tone="lock" class="mb-4">Encode paper tallies after voting closes.</Callout>
    <Callout v-if="!electronicMode" tone="info" class="mb-4">This election runs in paper support mode.</Callout>
    <div class="grid gap-5 xl:grid-cols-[420px_1fr]">
        <form class="card card-pad space-y-4 self-start" @submit.prevent="save">
            <h2 class="font-semibold">Encode a tally sheet</h2>
            <div>
                <label class="label" for="pp">Polling place</label
                ><select id="pp" v-model="place" class="input">
                    <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }} · {{ c.name }}</option>
                </select>
            </div>
            <div>
                <label class="label" for="ps">Position</label
                ><select id="ps" v-model="posId" class="input">
                    <option v-for="p in visible" :key="p.id" :value="p.id">{{ p.title }}{{ p.college ? `, ${p.college}` : '' }}</option>
                </select>
            </div>
            <div v-if="pos" class="space-y-2">
                <div v-for="c in pos.qualified_candidates" :key="c.id" class="flex items-center justify-between gap-3">
                    <label :for="`v-${c.id}`" class="text-sm">{{ c.full_name }}</label
                    ><input :id="`v-${c.id}`" v-model.number="votes[c.id]" type="number" min="0" class="input num h-10 w-28 text-right" />
                </div>
                <div class="flex items-center justify-between gap-3">
                    <label for="v-blank" class="text-ink-3 text-sm">Blank</label
                    ><input id="v-blank" v-model.number="votes.blank" type="number" min="0" class="input num h-10 w-28 text-right" />
                </div>
            </div>
            <p v-if="formErr(form)" class="error-text">{{ formErr(form) }}</p>
            <button class="btn-primary w-full" :disabled="!votingClosed || form.processing">Save for verification</button>
        </form>
        <div class="table-wrap self-start">
            <table class="table">
                <thead>
                    <tr>
                        <th>Polling place · position</th>
                        <th class="text-right">Total</th>
                        <th>Encoded by</th>
                        <th>Status</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="g in groups" :key="g.key">
                        <td>
                            <b class="text-ink">{{ g.place }}</b> · {{ g.position }}
                        </td>
                        <td class="num text-right">{{ fmtNumber(g.total) }}</td>
                        <td>{{ g.encoder?.full_name }}</td>
                        <td>
                            <StatusPill
                                :tone="g.verified ? 'ok' : 'warn'"
                                :label="g.verified ? `Verified by ${g.verified.full_name}` : 'Needs verification'"
                            />
                        </td>
                        <td class="text-right">
                            <button
                                v-if="!g.verified && g.encoder?.id !== staff?.id"
                                class="btn-secondary btn-sm"
                                @click="verify(g.place, g.list[0].position_id)"
                            >
                                Verify
                            </button>
                        </td>
                    </tr>
                </tbody>
            </table>
            <p v-if="!groups.length" class="text-ink-3 p-5 text-sm">No paper tallies encoded.</p>
        </div>
    </div>
</template>
