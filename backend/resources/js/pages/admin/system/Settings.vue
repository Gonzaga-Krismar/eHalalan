<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import ReasonDialog from '@/components/ehalalan/ReasonDialog.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, router, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';

defineOptions({ layout: AdminLayout });
const props = defineProps<{
    values: Record<string, number>;
    calendarRules: Record<string, number | number[]>;
    currentElectionId: string | null;
    elections: { id: string; name: string; status: string }[];
    readOnly: boolean;
}>();
const labels: Record<string, string> = {
    code_ttl_minutes: 'Sign-in code lifetime (minutes)',
    onsite_code_ttl_minutes: 'On-site code lifetime (minutes)',
    code_max_attempts: 'Wrong code attempts before lock',
    code_requests_per_window: 'Code requests per window',
    code_request_window_minutes: 'Code request window (minutes)',
    staff_idle_minutes: 'Staff idle sign-out (minutes)',
    complaint_window_hours: 'Complaint window after results (hours)',
    meeting_notice_days: 'Meeting notice (days before)',
    kiosk_reset_seconds: 'Kiosk reset after receipt (seconds)',
    kiosk_session_minutes: 'Kiosk ballot time limit (minutes)',
};
const ruleLabels: Record<string, string> = {
    campaign_max_days: 'Campaign, most days (Art. IV §2C)',
    freeze_days_before_voting: 'Freeze list, days before voting (Art. II §6)',
    miting_min_days_before: 'Miting de avance, days before (Art. II §10)',
    proclamation_max_days: 'Proclamation within days (Art. III §2K)',
    complaint_hours: 'Complaint hours (Art. III §2L)',
};
const form = useForm({
    values: { ...props.values },
    calendar_rules: Object.fromEntries(Object.entries(props.calendarRules).filter(([k]) => k !== 'election_months')) as Record<string, number>,
    current_election_id: props.currentElectionId,
});
const toggling = ref(false);
const toggle = (reason: string) =>
    router.post('/admin/maintenance', { enabled: !props.readOnly, reason }, { onSuccess: () => (toggling.value = false) });
</script>

<template>
    <Head title="Settings" />
    <PageHeader title="Settings" :crumbs="[{ label: 'System' }, { label: 'Settings' }]" />
    <div class="grid gap-5 xl:grid-cols-[1fr_380px]">
        <form class="space-y-5" @submit.prevent="form.put('/admin/settings', { preserveScroll: true })">
            <section class="card card-pad">
                <h2 class="font-semibold">Current election</h2>
                <select v-model="form.current_election_id" class="input mt-3 max-w-md" aria-label="Current election">
                    <option v-for="e in elections" :key="e.id" :value="e.id">{{ e.name }} ({{ e.status }})</option>
                </select>
                <p class="hint">Shown on the public site and used by default in the console.</p>
            </section>
            <section class="card card-pad">
                <h2 class="font-semibold">Codes, limits and windows</h2>
                <div class="mt-3 grid gap-3 sm:grid-cols-2">
                    <div v-for="(l, k) in labels" :key="k">
                        <label class="label" :for="k">{{ l }}</label
                        ><input :id="k" v-model.number="form.values[k]" type="number" class="input num" />
                    </div>
                </div>
            </section>
            <section class="card card-pad">
                <h2 class="font-semibold">Election Code rules (calendar Code check)</h2>
                <div class="mt-3 grid gap-3 sm:grid-cols-2">
                    <div v-for="(l, k) in ruleLabels" :key="k">
                        <label class="label" :for="k">{{ l }}</label
                        ><input :id="k" v-model.number="form.calendar_rules[k]" type="number" class="input num" />
                    </div>
                </div>
            </section>
            <p v-if="Object.keys(form.errors).length" class="error-text">{{ Object.values(form.errors)[0] }}</p>
            <button class="btn-primary" :disabled="form.processing">Save settings</button>
        </form>
        <section class="card card-pad self-start">
            <h2 class="font-semibold">Read-only / maintenance mode</h2>
            <p class="text-ink-3 mt-1 text-sm">
                Blocks every change (including ballots) while keeping pages readable. Use during incidents or restores.
            </p>
            <Callout :tone="readOnly ? 'warn' : 'ok'" class="mt-3">{{ readOnly ? 'Read-only mode is ON.' : 'Normal operation.' }}</Callout>
            <button class="mt-3 w-full" :class="readOnly ? 'btn-primary' : 'btn-danger'" @click="toggling = true">
                {{ readOnly ? 'Turn off read-only mode' : 'Turn on read-only mode' }}
            </button>
        </section>
    </div>
    <ReasonDialog
        :open="toggling"
        :title="readOnly ? 'Turn off read-only mode?' : 'Turn on read-only mode?'"
        :danger="!readOnly"
        :confirm-label="readOnly ? 'Turn off' : 'Turn on'"
        @close="toggling = false"
        @confirm="toggle"
    />
</template>
