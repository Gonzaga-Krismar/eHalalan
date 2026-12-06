<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { fmtDate, fmtTime } from '@/lib/format';
import { Head } from '@inertiajs/vue3';

defineOptions({ layout: PublicLayout });
defineProps<{ phases: { key: string; label: string; starts_at: string; ends_at: string | null; rule: string | null }[] }>();
const range = (s: string, e: string | null) => {
    if (!e || fmtDate(s) === fmtDate(e)) return e && fmtTime(s) !== fmtTime(e) ? `${fmtDate(s)}, ${fmtTime(s)}–${fmtTime(e)}` : fmtDate(s);
    return `${fmtDate(s)} – ${fmtDate(e)}`;
};
const now = Date.now();
</script>

<template>
    <Head title="Election calendar" />
    <h1 class="mb-4 text-xl font-semibold md:text-2xl">Election calendar</h1>
    <ol class="card divide-line divide-y">
        <li
            v-for="p in phases"
            :key="p.key"
            class="flex flex-wrap items-center justify-between gap-2 px-5 py-4"
            :class="new Date(p.ends_at ?? p.starts_at).getTime() < now && 'opacity-60'"
        >
            <div>
                <p class="font-medium">{{ p.label }}</p>
                <p v-if="p.rule" class="mono text-ink-3 text-[12px]">{{ p.rule }}</p>
            </div>
            <p class="num text-ink-2">{{ range(p.starts_at, p.ends_at) }}</p>
        </li>
        <li v-if="!phases.length" class="text-ink-3 px-5 py-8 text-center">The calendar has not been published yet.</li>
    </ol>
</template>
