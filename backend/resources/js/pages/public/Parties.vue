<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { Flag } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{
    parties: { id: string; name: string; acronym: string | null; platform: string | null; logo_url: string | null; candidates_count: number }[];
}>();
</script>

<template>
    <Head title="Parties" />
    <h1 class="mb-4 text-xl font-semibold md:text-2xl">Accredited parties</h1>
    <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="p in parties" :key="p.id">
            <Link :href="`/parties/${p.id}`" class="card hover:border-brand-600 flex h-full gap-4 p-4">
                <img v-if="p.logo_url" :src="p.logo_url" :alt="`${p.name} logo`" class="size-14 rounded-lg object-contain" />
                <div v-else class="bg-brand-50 text-brand-700 dark:bg-brand-950 grid size-14 shrink-0 place-items-center rounded-lg">
                    <Flag class="size-6" />
                </div>
                <div class="min-w-0">
                    <p class="font-semibold">
                        {{ p.name }} <span v-if="p.acronym" class="text-ink-3">({{ p.acronym }})</span>
                    </p>
                    <p class="num text-ink-3 text-sm">{{ p.candidates_count }} qualified candidates</p>
                    <p class="text-ink-2 mt-1.5 line-clamp-2 text-sm">{{ p.platform }}</p>
                </div>
            </Link>
        </li>
    </ul>
</template>
