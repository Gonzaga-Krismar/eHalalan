<script setup lang="ts">
import PublicLayout from '@/layouts/PublicLayout.vue';
import { Head } from '@inertiajs/vue3';

defineOptions({ layout: PublicLayout });
defineProps<{ dpo: string }>();
</script>

<template>
    <Head title="Privacy notice" />
    <article class="card card-pad text-ink-2 max-w-3xl space-y-4 sm:p-8">
        <h1 class="text-ink text-2xl font-semibold">Privacy notice</h1>
        <p>ELECOM of the CMU Supreme Student Council runs eHALALAN under the Data Privacy Act of 2012 (Republic Act No. 10173).</p>
        <h2 class="text-ink font-semibold">What we collect and why</h2>
        <ul class="list-disc space-y-1 pl-5">
            <li>
                <b>From the registrar's masterlist:</b> student ID, name, college, program, year level and enrollment status, to confirm you may vote.
                The masterlist is used only with the approval of the {{ dpo }}.
            </li>
            <li><b>From you:</b> an email address, to send one-time sign-in codes and election notices.</li>
            <li>
                <b>When you vote:</b> only <i>that</i> you voted, when, and whether online or on-site. Your ballot is stored separately with no name,
                ID, device or IP address. Nobody can link it to you.
            </li>
            <li><b>Candidates:</b> application documents, a photo and campaign materials, seen only by ELECOM until approved.</li>
        </ul>
        <h2 class="text-ink font-semibold">What we do not collect</h2>
        <p>Your CMU ID is checked in person by your college representative. It is never photographed, scanned or stored.</p>
        <h2 class="text-ink font-semibold">How long we keep it</h2>
        <p>
            Voter emails and masterlist records are deleted or anonymized after the protest period. Anonymous ballots, tallies and certified results
            are kept as official records.
        </p>
        <h2 class="text-ink font-semibold">Your rights</h2>
        <p>
            You may ask to see or correct your voter record (use "Request a correction" in your account), object to processing, or file a complaint
            with the {{ dpo }} or the National Privacy Commission.
        </p>
        <p class="text-ink-3 text-sm">Questions: visit the ELECOM office or write to the {{ dpo }}.</p>
    </article>
</template>
