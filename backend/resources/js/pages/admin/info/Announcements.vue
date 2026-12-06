<script setup lang="ts">
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import Pagination from '@/components/ehalalan/Pagination.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { announcementTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDateTime } from '@/lib/format';
import type { Paginated } from '@/types';
import { Head, Link, router } from '@inertiajs/vue3';
import { Copy, ExternalLink, Pencil } from 'lucide-vue-next';
import { computed, ref } from 'vue';

defineOptions({ layout: AdminLayout });
type A = {
    id: string;
    title: string;
    slug: string;
    type: string;
    type_label: string;
    status: string;
    publish_at: string | null;
    published_at: string | null;
    meeting_at: string | null;
    notice_met: boolean | null;
    facebook_caption: string | null;
    public_url: string;
};
const props = defineProps<{ items: Paginated<A>; type: string | null; selected: A | null; types: Record<string, string> }>();
const chips = [
    ['', 'All'],
    ['announcement', 'Announcements'],
    ['resolution', 'Resolutions'],
    ['meeting_notice', 'Meeting notices'],
    ['guideline', 'Guidelines'],
    ['document', 'Documents'],
];
const sel = computed(() => props.selected ?? props.items.data[0] ?? null);
const select = (a: A) =>
    router.get(
        '/admin/announcements',
        { type: props.type ?? undefined, selected: a.id },
        { preserveState: true, preserveScroll: true, only: ['selected'] },
    );
const statusText = (a: A) => {
    if (a.type === 'meeting_notice' && a.status === 'scheduled')
        return a.notice_met ? 'Scheduled, 3-day notice met' : 'Scheduled · less than 3 days notice';
    if (a.status === 'scheduled') return `Scheduled ${fmtDateTime(a.publish_at)}`;
    return a.status.charAt(0).toUpperCase() + a.status.slice(1);
};
const tone = (a: A) => (a.type === 'meeting_notice' && a.notice_met === false && a.status !== 'draft' ? 'warn' : announcementTone[a.status]);
const copied = ref(false);
const copy = async () => {
    if (!sel.value) return;
    await navigator.clipboard?.writeText(`${sel.value.facebook_caption}\n${sel.value.public_url}`);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
};
</script>

<template>
    <Head title="Announcements" />
    <PageHeader title="Announcements" :crumbs="[{ label: 'Info' }, { label: 'Announcements' }]">
        <template #actions><Link href="/admin/announcements/create" class="btn-primary">New post</Link></template>
    </PageHeader>
    <div class="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div class="min-w-0">
            <div class="mb-3 flex flex-wrap gap-2">
                <Link
                    v-for="[v, l] in chips"
                    :key="v"
                    :href="v ? `/admin/announcements?type=${v}` : '/admin/announcements'"
                    class="chip"
                    :class="(type ?? '') === v && 'chip-active'"
                    preserve-state
                    >{{ l }}</Link
                >
            </div>
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Title</th>
                            <th>Type</th>
                            <th>Status</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="a in items.data"
                            :key="a.id"
                            class="row-link"
                            :class="sel?.id === a.id && 'row-selected'"
                            tabindex="0"
                            @click="select(a)"
                            @keydown.enter="select(a)"
                        >
                            <td class="text-ink font-medium">{{ a.title }}</td>
                            <td>{{ a.type_label }}</td>
                            <td><StatusPill :tone="tone(a)" :label="statusText(a)" /></td>
                            <td class="text-right">
                                <Link :href="`/admin/announcements/${a.id}/edit`" class="btn-ghost btn-sm" :aria-label="`Edit ${a.title}`" @click.stop
                                    ><Pencil class="size-4"
                                /></Link>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <EmptyState
                    v-if="!items.data.length"
                    title="Nothing posted yet"
                    text="Create the first announcement, resolution or meeting notice."
                />
            </div>
            <Pagination :meta="items" />
        </div>
        <aside v-if="sel" class="self-start xl:sticky xl:top-20">
            <h2 class="text-ink-2 mb-2 text-sm font-semibold">Copy for Facebook</h2>
            <div class="card card-pad bg-surface-2">
                <p class="text-ink">{{ sel.facebook_caption }}</p>
                <p class="text-ink-3 mt-3 text-sm">+ link to this post ·</p>
                <a :href="sel.public_url" target="_blank" rel="noopener" class="link inline-flex items-center gap-1 text-sm break-all"
                    >{{ sel.public_url.replace(/^https?:\/\//, '') }}<ExternalLink class="size-3.5 shrink-0"
                /></a>
            </div>
            <button class="btn-secondary mt-3 w-full" :disabled="sel.status !== 'published'" @click="copy">
                <Copy class="size-4" />{{ copied ? 'Copied' : 'Copy caption' }}
            </button>
            <p v-if="sel.status !== 'published'" class="hint">Publish the post before sharing it.</p>
            <p class="hint">eHALALAN does not post to Facebook automatically. Paste this on the official page.</p>
        </aside>
    </div>
</template>
