<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
defineProps<{ meta: { from: number | null; to: number | null; total: number; prev_page_url: string | null; next_page_url: string | null } }>();
</script>

<template>
    <div v-if="meta.total" class="text-ink-3 flex items-center justify-between gap-3 px-1 pt-3 text-sm">
        <p class="num">Showing {{ meta.from }}–{{ meta.to }} of {{ meta.total.toLocaleString() }}</p>
        <div class="flex gap-2">
            <Link v-if="meta.prev_page_url" :href="meta.prev_page_url" preserve-scroll class="btn-secondary btn-sm">Previous</Link>
            <Link v-if="meta.next_page_url" :href="meta.next_page_url" preserve-scroll class="btn-secondary btn-sm">Next</Link>
        </div>
    </div>
</template>
