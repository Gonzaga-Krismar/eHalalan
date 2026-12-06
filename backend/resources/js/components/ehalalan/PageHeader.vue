<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { ChevronRight } from 'lucide-vue-next';

defineProps<{ title: string; description?: string; crumbs?: { label: string; href?: string }[] }>();
</script>

<template>
    <header class="mb-5 sm:mb-6">
        <nav v-if="crumbs?.length" aria-label="Breadcrumb" class="text-ink-3 mb-2 hidden items-center gap-1 text-[13px] md:flex">
            <template v-for="(c, i) in crumbs" :key="i">
                <Link v-if="c.href" :href="c.href" class="hover:text-ink">{{ c.label }}</Link>
                <span v-else aria-current="page">{{ c.label }}</span>
                <ChevronRight v-if="i < crumbs.length - 1" class="size-3.5" aria-hidden="true" />
            </template>
        </nav>
        <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2.5">
                    <h1 class="text-ink text-xl font-semibold sm:text-2xl">{{ title }}</h1>
                    <slot name="chip" />
                </div>
                <p v-if="description" class="text-ink-3 mt-1 max-w-3xl text-sm">{{ description }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
        </div>
    </header>
</template>
