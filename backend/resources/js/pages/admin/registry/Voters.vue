<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { activationLabel, activationTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import type { Paginated } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { reactive } from 'vue';

defineOptions({ layout: AdminLayout });
type V = {
    student_id: string;
    full_name: string;
    college: string;
    program: string;
    year_level: number;
    enrollment_status: string;
    eligible: boolean;
    activation: string;
    has_voted: boolean;
    removed: boolean;
};
const props = defineProps<{ voters: Paginated<V>; filters: Record<string, string>; colleges: { code: string; name: string }[] }>();
const f = reactive({ q: props.filters.q ?? '', college: props.filters.college ?? '', activation: props.filters.activation ?? '' });
const apply = () => router.get('/admin/registry/voters', Object.fromEntries(Object.entries(f).filter(([, v]) => v)), { preserveState: true });
</script>

<template>
    <Head title="Voter search" />
    <PageHeader
        title="Voter search"
        description="Eligibility, activation and whether a student has voted. Ballot content is never available."
        :crumbs="[{ label: 'Voter Registry' }, { label: 'Voter search' }]"
    />
    <form class="mb-4 flex flex-wrap gap-2" @submit.prevent="apply">
        <input v-model="f.q" class="input max-w-xs" placeholder="Student ID or name" aria-label="Search" />
        <select v-model="f.college" class="input w-auto" aria-label="College">
            <option value="">All colleges</option>
            <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }}</option>
        </select>
        <select v-model="f.activation" class="input w-auto" aria-label="Activation">
            <option value="">Any activation</option>
            <option value="active">Active</option>
            <option value="waiting">Awaiting approval</option>
        </select>
        <button class="btn-secondary">Filter</button>
    </form>
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Student ID</th>
                    <th>Name</th>
                    <th>College · program</th>
                    <th class="text-right">Year</th>
                    <th>Eligibility</th>
                    <th>Account</th>
                    <th>Voted</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="v in voters.data" :key="v.student_id">
                    <td class="mono">{{ v.student_id }}</td>
                    <td class="text-ink font-medium">{{ v.full_name }}</td>
                    <td>{{ v.college }} · {{ v.program }}</td>
                    <td class="num text-right">{{ v.year_level }}</td>
                    <td>
                        <StatusPill
                            :tone="v.eligible ? 'ok' : 'bad'"
                            :label="v.removed ? 'Removed' : v.eligible ? 'Eligible' : v.enrollment_status"
                        />
                    </td>
                    <td><StatusPill :tone="activationTone[v.activation]" :label="activationLabel[v.activation]" /></td>
                    <td><StatusPill :tone="v.has_voted ? 'ok' : 'mute'" :label="v.has_voted ? 'Has voted' : 'Has not voted'" /></td>
                </tr>
            </tbody>
        </table>
        <EmptyState v-if="!voters.data.length" title="No voters match" />
    </div>
    <Pagination :meta="voters" />
</template>
