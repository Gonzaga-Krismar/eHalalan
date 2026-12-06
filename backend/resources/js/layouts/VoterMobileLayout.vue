<script setup lang="ts">
import DevCode from '@/components/ehalalan/DevCode.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { Link } from '@inertiajs/vue3';
import { ChevronLeft } from 'lucide-vue-next';

/** Focused phone-first flow (activation, sign-in, ballot): one task per screen, no bottom navigation. */
defineProps<{ back?: string; title?: string }>();
</script>

<template>
    <div class="bg-canvas min-h-dvh">
        <header class="border-line bg-surface sticky top-0 z-20 border-b">
            <div class="mx-auto flex h-14 max-w-md items-center gap-2 px-4">
                <Link v-if="back" :href="back" class="text-ink-2 hover:bg-mute-bg -ml-2 grid size-10 place-items-center rounded-lg" aria-label="Back"
                    ><ChevronLeft class="size-5"
                /></Link>
                <Link v-else href="/" aria-label="eHALALAN home"><Logo :size="28" :wordmark="!title" /></Link>
                <h1 v-if="title" class="truncate text-[17px] font-semibold">{{ title }}</h1>
                <div class="ml-auto"><slot name="header-right" /></div>
            </div>
        </header>
        <main id="main" class="mx-auto w-full max-w-md px-4 pt-5 pb-10">
            <DevCode />
            <slot />
        </main>
        <Toasts />
    </div>
</template>
