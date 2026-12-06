<script setup lang="ts">
import Pagination from '@/components/ehalalan/Pagination.vue';
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDate } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import { ChevronRight } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{
    type: string | null;
    items: Paginated<{
        id: string;
        title: string;
        slug: string;
        type: string;
        published_at: string | null;
        publish_at: string | null;
        meeting_at: string | null;
    }>;
}>();
const chips = [
    { v: '', l: 'All' },
    { v: 'announcement', l: 'Announcements' },
    { v: 'resolution', l: 'Resolutions' },
    { v: 'meeting_notice', l: 'Meeting notices' },
];
const typeLabel: Record<string, string> = { announcement: 'Announcement', resolution: 'Resolution', meeting_notice: 'Meeting notice' };
</script>

<template>
    <Head title="Announcements" />
    <h1 class="mb-4 text-xl font-semibold md:text-2xl">Announcements</h1>
    <div class="mb-4 flex flex-wrap gap-2">
        <Link
            v-for="c in chips"
            :key="c.v"
            :href="c.v ? `/announcements?type=${c.v}` : '/announcements'"
            class="chip"
            :class="(type ?? '') === c.v && 'chip-active'"
            >{{ c.l }}</Link
        >
    </div>
    <ul class="card divide-line divide-y overflow-hidden">
        <li v-for="a in items.data" :key="a.id">
            <Link :href="`/announcements/${a.slug}`" class="hover:bg-surface-2 flex items-center justify-between gap-3 px-5 py-4">
                <span
                    ><span class="block font-medium">{{ a.title }}</span
                    ><span class="text-ink-3 text-sm"
                        >{{ typeLabel[a.type] }} ·
                        {{ fmtDate(a.published_at ?? a.publish_at, { month: 'short', day: 'numeric', year: 'numeric' }) }}</span
                    ></span
                >
                <ChevronRight class="text-ink-3 size-5" />
            </Link>
        </li>
        <li v-if="!items.data.length" class="text-ink-3 px-5 py-8 text-center text-sm">Nothing posted yet.</li>
    </ul>
    <Pagination :meta="items" />
</template>
