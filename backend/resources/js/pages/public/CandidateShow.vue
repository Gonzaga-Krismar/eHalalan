<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { ChevronLeft, FileText, UserRound } from 'lucide-vue-next';

defineOptions({ layout: PublicLayout });
defineProps<{
    candidate: {
        id: string;
        full_name: string;
        party: string;
        party_id: string | null;
        college: string | null;
        program: string | null;
        year_level: number | null;
        photo_url: string | null;
        platform: string | null;
        position: string;
        materials: { id: string; title: string; url: string; mime: string }[];
        party_logo: string | null;
    };
}>();
</script>

<template>
    <Head :title="candidate.full_name" />
    <Link href="/candidates" class="link inline-flex items-center gap-1 text-sm"><ChevronLeft class="size-4" />All candidates</Link>
    <article class="card card-pad mt-3 sm:p-8">
        <div class="flex flex-col gap-5 sm:flex-row">
            <img
                v-if="candidate.photo_url"
                :src="candidate.photo_url"
                :alt="`Photo of ${candidate.full_name}`"
                class="size-28 rounded-xl object-cover"
            />
            <div v-else class="bg-mute-bg text-ink-3 grid size-28 place-items-center rounded-xl">
                <UserRound class="size-12" aria-hidden="true" />
            </div>
            <div>
                <p class="eyebrow">{{ candidate.position }}</p>
                <h1 class="mt-1 text-2xl font-semibold">{{ candidate.full_name }}</h1>
                <p class="text-ink-3 mt-1">
                    <Link v-if="candidate.party_id" :href="`/parties/${candidate.party_id}`" class="link">{{ candidate.party }}</Link
                    ><span v-else>Independent</span> · {{ candidate.college }}<span v-if="candidate.program"> · {{ candidate.program }}</span
                    ><span v-if="candidate.year_level"> · Year {{ candidate.year_level }}</span>
                </p>
            </div>
        </div>
        <h2 class="mt-8 text-lg font-semibold">Plan of action</h2>
        <p class="text-ink-2 mt-2 max-w-3xl whitespace-pre-line">{{ candidate.platform || 'No plan of action submitted.' }}</p>
        <template v-if="candidate.materials.length">
            <h2 class="mt-8 text-lg font-semibold">Campaign materials</h2>
            <ul class="mt-3 grid gap-2 sm:grid-cols-2">
                <li v-for="m in candidate.materials" :key="m.id">
                    <a :href="m.url" target="_blank" rel="noopener" class="card hover:border-brand-600 flex items-center gap-3 p-3"
                        ><FileText class="text-ink-3 size-5" />{{ m.title }}</a
                    >
                </li>
            </ul>
        </template>
        <p class="text-ink-3 mt-8 text-[13px]">Shown because ELECOM found this candidate qualified. Only approved materials appear here.</p>
    </article>
</template>
