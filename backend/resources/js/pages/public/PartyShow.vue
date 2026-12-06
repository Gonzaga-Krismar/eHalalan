<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { ChevronLeft, FileText } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{
    party: { id: string; name: string; acronym: string | null; platform: string | null; logo_url: string | null };
    candidates: { id: string; full_name: string; position: string; college: string | null }[];
    materials: { id: string; title: string; url: string }[];
}>();
</script>

<template>
    <Head :title="party.name" />
    <Link href="/parties" class="link inline-flex items-center gap-1 text-sm"><ChevronLeft class="size-4" />All parties</Link>
    <div class="card card-pad mt-3 sm:p-8">
        <div class="flex items-center gap-4">
            <img v-if="party.logo_url" :src="party.logo_url" :alt="`${party.name} logo`" class="size-16 rounded-lg object-contain" />
            <div>
                <h1 class="text-2xl font-semibold">{{ party.name }}</h1>
                <p v-if="party.acronym" class="text-ink-3">{{ party.acronym }}</p>
            </div>
        </div>
        <h2 class="mt-6 font-semibold">Platform</h2>
        <p class="text-ink-2 mt-2 max-w-3xl whitespace-pre-line">{{ party.platform || '—' }}</p>
        <h2 class="mt-6 font-semibold">Candidates</h2>
        <ul class="divide-line border-line mt-2 divide-y rounded-xl border">
            <li v-for="c in candidates" :key="c.id">
                <Link :href="`/candidates/${c.id}`" class="hover:bg-surface-2 flex justify-between gap-3 px-4 py-3"
                    ><span class="font-medium">{{ c.full_name }}</span
                    ><span class="text-ink-3 text-sm">{{ c.position }} · {{ c.college }}</span></Link
                >
            </li>
            <li v-if="!candidates.length" class="text-ink-3 px-4 py-3 text-sm">No qualified candidates yet.</li>
        </ul>
        <template v-if="materials.length">
            <h2 class="mt-6 font-semibold">Materials</h2>
            <ul class="mt-2 grid gap-2 sm:grid-cols-2">
                <li v-for="m in materials" :key="m.id">
                    <a :href="m.url" target="_blank" rel="noopener" class="card flex items-center gap-3 p-3"
                        ><FileText class="text-ink-3 size-5" />{{ m.title }}</a
                    >
                </li>
            </ul>
        </template>
    </div>
</template>
