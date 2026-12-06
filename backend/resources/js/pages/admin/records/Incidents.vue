<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import Modal from '@/components/ehalalan/Modal.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { caseLabel, caseTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDateTime } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, router, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';

defineOptions({ layout: AdminLayout });
type Row = { id: string; type: string; type_label: string; subject: string; status: string; filed_at: string };
type Sel = Row & {
    description: string | null;
    resolution: string | null;
    component: string | null;
    cause: string | null;
    recovery_steps: string | null;
    occurred_at: string | null;
    resolved_at: string | null;
};
const props = defineProps<{ items: Paginated<Row>; selected: Sel | null; types: Record<string, string> }>();
const select = (id: string) =>
    router.get('/admin/records/incidents', { selected: id }, { preserveState: true, preserveScroll: true, only: ['selected'] });
const logging = ref(false);
const form = useForm({ type: 'technical_incident', subject: '', component: '', cause: '', recovery_steps: '', description: '', occurred_at: '' });
const resolving = ref(false);
const res = useForm({ outcome: 'resolve', decision: '' });
const breachTemplate = `What happened:\nWhen it was discovered:\nPersonal data involved (categories, number of students):\nLikely harm:\nContainment steps taken:\nNotified the DPO at:\nNPC notification needed within 72 hours? (yes/no, why):\nStudents to notify:`;
const startBreach = () => {
    form.type = 'breach';
    form.description = breachTemplate;
};
</script>

<template>
    <Head title="Technical incidents" />
    <PageHeader
        title="Technical incidents"
        description="Outages, connectivity loss, recovery actions and personal data breaches (Table 2.3)."
        :crumbs="[{ label: 'Records' }, { label: 'Technical incidents' }]"
    >
        <template #actions><button class="btn-primary" @click="logging = true">Log incident</button></template>
    </PageHeader>
    <div class="grid gap-5 xl:grid-cols-[1fr_420px]">
        <div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Filed</th>
                            <th>Type</th>
                            <th>Subject</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="r in items.data"
                            :key="r.id"
                            class="row-link"
                            :class="selected?.id === r.id && 'row-selected'"
                            tabindex="0"
                            @click="select(r.id)"
                            @keydown.enter="select(r.id)"
                        >
                            <td class="num whitespace-nowrap">{{ fmtDateTime(r.filed_at) }}</td>
                            <td>{{ r.type_label }}</td>
                            <td class="text-ink">{{ r.subject }}</td>
                            <td><StatusPill :tone="caseTone[r.status]" :label="caseLabel[r.status]" /></td>
                        </tr>
                    </tbody>
                </table>
                <EmptyState v-if="!items.data.length" title="No incidents logged" />
            </div>
            <Pagination :meta="items" />
        </div>
        <aside v-if="selected" class="card card-pad self-start">
            <h2 class="font-semibold">{{ selected.subject }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
                <div>
                    <dt class="text-ink-3">Affected component</dt>
                    <dd>{{ selected.component || '—' }}</dd>
                </div>
                <div>
                    <dt class="text-ink-3">Occurred</dt>
                    <dd>{{ fmtDateTime(selected.occurred_at ?? selected.filed_at) }}</dd>
                </div>
                <div>
                    <dt class="text-ink-3">Cause</dt>
                    <dd class="whitespace-pre-line">{{ selected.cause || '—' }}</dd>
                </div>
                <div>
                    <dt class="text-ink-3">Recovery steps</dt>
                    <dd class="whitespace-pre-line">{{ selected.recovery_steps || '—' }}</dd>
                </div>
                <div v-if="selected.description">
                    <dt class="text-ink-3">Details</dt>
                    <dd class="whitespace-pre-line">{{ selected.description }}</dd>
                </div>
            </dl>
            <Callout v-if="selected.resolution" tone="ok" class="mt-3" :title="`Resolved ${fmtDateTime(selected.resolved_at)}`">{{
                selected.resolution
            }}</Callout>
            <button v-else class="btn-secondary mt-4 w-full" @click="resolving = true">Mark resolved</button>
        </aside>
    </div>
    <Modal :open="logging" title="Log a technical incident" @close="logging = false">
        <form id="inc" class="space-y-4" @submit.prevent="form.post('/admin/records/cases', { onSuccess: () => (logging = false) })">
            <div class="flex gap-2">
                <label class="chip" :class="form.type === 'technical_incident' && 'chip-active'"
                    ><input v-model="form.type" type="radio" value="technical_incident" class="sr-only" />Technical incident</label
                ><label class="chip" :class="form.type === 'breach' && 'chip-active'" @click="startBreach"
                    ><input v-model="form.type" type="radio" value="breach" class="sr-only" />Personal data breach</label
                >
            </div>
            <div>
                <label class="label" for="is">Subject</label
                ><input id="is" v-model="form.subject" class="input" required placeholder="e.g. Campus internet down at CISC polling place" />
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
                <div>
                    <label class="label" for="ic">Affected component</label
                    ><input id="ic" v-model="form.component" class="input" placeholder="Database, mail, kiosk, network…" />
                </div>
                <div><label class="label" for="io">When</label><input id="io" v-model="form.occurred_at" type="datetime-local" class="input" /></div>
            </div>
            <div><label class="label" for="ica">Cause</label><textarea id="ica" v-model="form.cause" class="input" rows="2" /></div>
            <div><label class="label" for="ir">Recovery steps</label><textarea id="ir" v-model="form.recovery_steps" class="input" rows="2" /></div>
            <div><label class="label" for="id">Details</label><textarea id="id" v-model="form.description" class="input" rows="6" /></div>
        </form>
        <template #footer
            ><button class="btn-secondary" @click="logging = false">Cancel</button
            ><button form="inc" class="btn-primary" :disabled="form.processing">Log</button></template
        >
    </Modal>
    <Modal :open="resolving" title="Mark incident resolved" @close="resolving = false">
        <form
            id="rs"
            @submit.prevent="
                res.post(`/admin/records/cases/${selected!.id}/decision`, { preserveScroll: true, onSuccess: () => (resolving = false) })
            "
        >
            <label class="label" for="rd">What fixed it?</label><textarea id="rd" v-model="res.decision" class="input" rows="4" required />
        </form>
        <template #footer
            ><button class="btn-secondary" @click="resolving = false">Cancel</button
            ><button form="rs" class="btn-primary" :disabled="res.processing">Save</button></template
        >
    </Modal>
</template>
