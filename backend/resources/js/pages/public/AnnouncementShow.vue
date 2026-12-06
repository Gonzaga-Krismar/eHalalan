<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDateTime, fmtFull } from '@/lib/format';
import { Head, Link } from '@inertiajs/vue3';
import { CalendarClock, ChevronLeft, Download } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{
    item: {
        title: string;
        slug: string;
        body: string | null;
        published_at: string | null;
        publish_at: string | null;
        meeting_at: string | null;
        attachment_name: string | null;
    };
    typeLabel: string;
}>();
</script>

<template>
    <Head :title="item.title" />
    <Link href="/announcements" class="link inline-flex items-center gap-1 text-sm"><ChevronLeft class="size-4" />Announcements</Link>
    <article class="card card-pad mt-3 max-w-3xl sm:p-8">
        <p class="eyebrow">{{ typeLabel }}</p>
        <h1 class="mt-2 text-2xl font-semibold">{{ item.title }}</h1>
        <p class="text-ink-3 mt-1 text-sm">Posted {{ fmtFull(item.published_at ?? item.publish_at) }}</p>
        <p v-if="item.meeting_at" class="bg-info-bg text-info-fg mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <CalendarClock class="size-4" />Meeting: {{ fmtDateTime(item.meeting_at) }}
        </p>
        <!-- Body is written by authorized ELECOM officers only (FR-05). -->
        <div class="prose-content text-ink-2 mt-5 space-y-3" v-html="item.body" />
        <a v-if="item.attachment_name" :href="`/announcements/${item.slug}/attachment`" class="btn-secondary mt-6"
            ><Download class="size-4" />{{ item.attachment_name }}</a
        >
    </article>
</template>

<style scoped>
.prose-content :deep(h3) {
    font-weight: 600;
    color: var(--ink);
    margin-top: 1rem;
}
.prose-content :deep(ul) {
    list-style: disc;
    padding-left: 1.25rem;
}
.prose-content :deep(a) {
    color: var(--primary);
    text-decoration: underline;
}
</style>
