<script setup lang="ts">
import type { SharedProps } from '@/types';
import { usePage } from '@inertiajs/vue3';
const page = usePage<SharedProps>();
</script>

<template>
    <div
        v-if="page.props.flash?.dev_code"
        class="border-gold-400 bg-gold-100 text-gold-700 mx-auto mb-3 max-w-md rounded-lg border border-dashed px-3 py-2 text-center text-[13px]"
    >
        Local demo only — the emailed code is <span class="mono font-semibold">{{ page.props.flash.dev_code }}</span>
    </div>
</template>
