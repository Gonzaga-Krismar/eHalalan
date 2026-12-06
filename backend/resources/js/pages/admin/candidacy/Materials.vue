<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDate } from '@/lib/format';
import { Head, router } from '@inertiajs/vue3';
import { ExternalLink } from 'lucide-vue-next';

defineOptions({ layout: AdminLayout });
defineProps<{
    materials: { id: string; title: string; owner: string; status: string; url: string; created_at: string }[];
    photos: { id: string; full_name: string; status: string; url: string }[];
}>();
const tone = (s: string) => (s === 'approved' ? 'ok' : s === 'rejected' ? 'bad' : 'info');
const review = (url: string, approve: boolean) => router.post(url, { approve }, { preserveScroll: true });
</script>

<template>
    <Head title="Materials and photos" />
    <PageHeader
        title="Campaign materials and photos"
        description="Nothing is public until approved here (FR-12)."
        :crumbs="[{ label: 'Candidacy' }, { label: 'Materials and photos' }]"
    />
    <div class="grid gap-5 xl:grid-cols-2">
        <section class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th>Material</th>
                        <th>Owner</th>
                        <th>Status</th>
                        <th class="text-right">Decision</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="m in materials" :key="m.id">
                        <td>
                            <a :href="m.url" target="_blank" rel="noopener" class="link inline-flex items-center gap-1"
                                >{{ m.title }}<ExternalLink class="size-3.5"
                            /></a>
                            <p class="text-ink-3 text-[12px]">{{ fmtDate(m.created_at) }}</p>
                        </td>
                        <td>{{ m.owner }}</td>
                        <td><StatusPill :tone="tone(m.status)" :label="m.status" /></td>
                        <td class="text-right whitespace-nowrap">
                            <template v-if="m.status === 'pending'"
                                ><button class="btn-secondary btn-sm mr-1" @click="review(`/admin/candidacy/materials/${m.id}`, true)">Approve</button
                                ><button class="btn-ghost btn-sm text-bad-fg" @click="review(`/admin/candidacy/materials/${m.id}`, false)">
                                    Reject
                                </button></template
                            >
                        </td>
                    </tr>
                </tbody>
            </table>
            <EmptyState v-if="!materials.length" title="No materials uploaded" />
        </section>
        <section class="card card-pad">
            <h2 class="font-semibold">Candidate photos</h2>
            <ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <li v-for="p in photos" :key="p.id" class="border-line rounded-xl border p-2">
                    <img :src="p.url" :alt="`Photo submitted by ${p.full_name}`" class="aspect-square w-full rounded-lg object-cover" />
                    <p class="mt-2 truncate text-sm font-medium">{{ p.full_name }}</p>
                    <StatusPill :tone="tone(p.status)" :label="p.status" />
                    <div v-if="p.status === 'pending'" class="mt-2 flex gap-1">
                        <button class="btn-secondary btn-sm flex-1" @click="review(`/admin/candidacy/${p.id}/photo`, true)">Approve</button
                        ><button class="btn-ghost btn-sm" aria-label="Reject" @click="review(`/admin/candidacy/${p.id}/photo`, false)">✕</button>
                    </div>
                </li>
            </ul>
            <EmptyState v-if="!photos.length" title="No photos uploaded" />
        </section>
    </div>
</template>
