<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { toLocalInput } from '@/lib/format';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { Trash2 } from 'lucide-vue-next';

defineOptions({ layout: AdminLayout });
type P = { id: string; title: string; seats: number; max_votes: number | null; college: string | null; sort_order: number; candidates_count: number };
const props = defineProps<{ election: Record<string, any>; positions: P[]; colleges: { code: string; name: string }[] }>();
const e = props.election;
const { can } = useShared();
const form = useForm({
    name: e.name,
    scope: e.scope,
    college: e.college ?? '',
    start_at: toLocalInput(e.start_at),
    end_at: toLocalInput(e.end_at),
    onsite_end_at: toLocalInput(e.onsite_end_at),
    grace_minutes: Number(e.grace_minutes ?? 10),
    online_enabled: !!e.online_enabled,
    onsite_enabled: !!e.onsite_enabled,
    electronic_ballot_enabled: !!e.electronic_ballot_enabled,
    is_mock: !!e.is_mock,
});
const pos = useForm({ title: '', seats: 1, college: '', sort_order: props.positions.length });
const update = (p: P, field: 'sort_order' | 'seats', value: number) =>
    router.put(
        `/admin/positions/${p.id}`,
        { title: p.title, seats: p.seats, max_votes: p.max_votes, college: p.college, sort_order: p.sort_order, [field]: value },
        { preserveScroll: true },
    );
</script>

<template>
    <Head :title="e.name" />
    <PageHeader :title="e.name" :crumbs="[{ label: 'Info' }, { label: 'Elections', href: '/admin/elections' }, { label: e.name }]">
        <template #actions><Link v-if="can('voting.view')" :href="`/admin/elections/${e.id}/preview`" class="btn-secondary">Preview ballot</Link></template>
    </PageHeader>
    <div class="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form class="card card-pad space-y-4 self-start" @submit.prevent="form.put(`/admin/elections/${e.id}`, { preserveScroll: true })">
            <h2 class="font-semibold">Settings</h2>
            <div><label class="label" for="n">Name</label><input id="n" v-model="form.name" class="input" required /></div>
            <div>
                <label class="label" for="s">Voting opens</label><input id="s" v-model="form.start_at" type="datetime-local" class="input" required />
            </div>
            <div>
                <label class="label" for="c">Voting closes</label><input id="c" v-model="form.end_at" type="datetime-local" class="input" required />
            </div>
            <div>
                <label class="label" for="o">On-site closes (optional)</label
                ><input id="o" v-model="form.onsite_end_at" type="datetime-local" class="input" />
            </div>
            <div>
                <label class="label" for="g">Grace period after close (minutes)</label>
                <input id="g" v-model.number="form.grace_minutes" type="number" min="0" max="60" class="input" required />
                <p class="text-ink-3 mt-1 text-xs">Only voters who opened their ballot before closing can submit during this time.</p>
            </div>
            <div class="space-y-2 text-sm">
                <label class="flex items-center gap-2"
                    ><input v-model="form.online_enabled" type="checkbox" class="accent-brand-700" />Online voting</label
                >
                <label class="flex items-center gap-2"
                    ><input v-model="form.onsite_enabled" type="checkbox" class="accent-brand-700" />On-site kiosks</label
                >
                <label class="flex items-center gap-2"
                    ><input v-model="form.electronic_ballot_enabled" type="checkbox" class="accent-brand-700" />Electronic ballot</label
                >
                <label class="flex items-center gap-2"><input v-model="form.is_mock" type="checkbox" class="accent-brand-700" />Mock election</label>
            </div>
            <p v-if="Object.keys(form.errors).length" class="error-text">{{ Object.values(form.errors)[0] }}</p>
            <button class="btn-primary w-full" :disabled="form.processing">Save</button>
        </form>
        <section>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th class="w-16">Order</th>
                            <th>Position</th>
                            <th>College</th>
                            <th class="w-20 text-right">Seats</th>
                            <th class="text-right">Candidates</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="p in positions" :key="p.id">
                            <td>
                                <input
                                    :value="p.sort_order"
                                    type="number"
                                    class="input num h-9 w-16 text-sm"
                                    :aria-label="`Order of ${p.title}`"
                                    @change="update(p, 'sort_order', +($event.target as HTMLInputElement).value)"
                                />
                            </td>
                            <td class="text-ink font-medium">{{ p.title }}</td>
                            <td>{{ p.college ?? 'University-wide' }}</td>
                            <td>
                                <input
                                    :value="p.seats"
                                    type="number"
                                    min="1"
                                    class="input num h-9 w-16 text-right text-sm"
                                    :aria-label="`Seats for ${p.title}`"
                                    @change="update(p, 'seats', +($event.target as HTMLInputElement).value)"
                                />
                            </td>
                            <td class="num text-right">{{ p.candidates_count }}</td>
                            <td class="text-right">
                                <button
                                    v-if="!p.candidates_count"
                                    class="btn-ghost btn-sm text-bad-fg"
                                    :aria-label="`Remove ${p.title}`"
                                    @click="router.delete(`/admin/positions/${p.id}`, { preserveScroll: true })"
                                >
                                    <Trash2 class="size-4" />
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <form
                class="card card-pad mt-4 flex flex-wrap items-end gap-3"
                @submit.prevent="pos.post(`/admin/elections/${e.id}/positions`, { preserveScroll: true, onSuccess: () => pos.reset('title') })"
            >
                <div class="min-w-48 flex-1">
                    <label class="label" for="pt">Add position</label
                    ><input id="pt" v-model="pos.title" class="input" placeholder="e.g. Treasurer" required />
                </div>
                <div>
                    <label class="label" for="pc">College</label
                    ><select id="pc" v-model="pos.college" class="input w-40">
                        <option value="">University-wide</option>
                        <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }}</option>
                    </select>
                </div>
                <div>
                    <label class="label" for="ps">Seats</label><input id="ps" v-model.number="pos.seats" type="number" min="1" class="input w-20" />
                </div>
                <button class="btn-secondary" :disabled="pos.processing">Add</button>
            </form>
        </section>
    </div>
</template>
