<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDate } from '@/lib/format';
import { Head, Link } from '@inertiajs/vue3';
import { FileText } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{ items: { id: string; title: string; slug: string; type: string; published_at: string | null; attachment_name: string | null }[] }>();
const label: Record<string, string> = { guideline: 'Guideline', document: 'Official document', resolution: 'Resolution' };
</script>

<template>
    <Head title="Guidelines and documents" />
    <h1 class="mb-1 text-xl font-semibold md:text-2xl">Guidelines and official documents</h1>
    <p class="text-ink-3 mb-4">
        Resolutions, guidelines and forms published by ELECOM. <Link href="/election-code" class="link">Read the Election Code.</Link>
    </p>
    <ul class="grid gap-3 sm:grid-cols-2">
        <li v-for="d in items" :key="d.id" class="card flex items-start gap-3 p-4">
            <FileText class="text-brand-700 dark:text-brand-300 mt-0.5 size-5 shrink-0" />
            <div class="min-w-0 flex-1">
                <Link :href="`/announcements/${d.slug}`" class="font-medium hover:underline">{{ d.title }}</Link>
                <p class="text-ink-3 text-sm">
                    {{ label[d.type] }} · {{ fmtDate(d.published_at, { month: 'short', day: 'numeric', year: 'numeric' }) }}
                </p>
                <a v-if="d.attachment_name" :href="`/announcements/${d.slug}/attachment`" class="link mt-1 inline-block text-sm">Download PDF</a>
            </div>
        </li>
        <li v-if="!items.length" class="text-ink-3">No documents yet.</li>
    </ul>
</template>
