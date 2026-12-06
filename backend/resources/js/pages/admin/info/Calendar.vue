<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import { useShared } from '@/composables/useShared';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { Head, useForm } from '@inertiajs/vue3';
import { Check, X } from 'lucide-vue-next';
import { computed } from 'vue';

defineOptions({ layout: AdminLayout });
type Check = { status: 'ok' | 'fail' | 'info' | null; label: string | null; reason: string | null; rule: string | null; days?: number | null };
const props = defineProps<{
    rows: { key: string; label: string; starts_at: string | null; ends_at: string | null }[];
    checks: Record<string, Check>;
    refs: Record<string, string | null>;
    ruleValues: Record<string, number | number[]>;
}>();
const { props: shared, can } = useShared();
const single = ['election_period', 'voter_list_freeze'];
const form = useForm<{ phases: Record<string, { starts_at: string; ends_at: string }>; override_reason: string }>({
    phases: Object.fromEntries(props.rows.map((r) => [r.key, { starts_at: r.starts_at ?? '', ends_at: r.ends_at ?? '' }])),
    override_reason: '',
});

// Live Code check in the browser (same rules as the server, which re-checks on save).
const R = props.ruleValues as {
    election_months: number[];
    campaign_max_days: number;
    freeze_days_before_voting: number;
    miting_min_days_before: number;
    proclamation_max_days: number;
    complaint_hours: number;
};
const day = (s: string) => (s ? new Date(new Date(s).setHours(0, 0, 0, 0)).getTime() : NaN);
const diff = (a: string, b: string) => Math.round((day(b) - day(a)) / 86400000);
const end = (k: string) => form.phases[k]?.ends_at || form.phases[k]?.starts_at;
const live = computed<Record<string, Check>>(() => {
    const p = form.phases;
    const ok = (cond: boolean, label: string, reason: string, k: string): Check => ({
        status: cond ? 'ok' : 'fail',
        label,
        reason: cond ? null : reason,
        rule: props.refs[k],
    });
    const months = (s: string) => !!s && R.election_months.includes(new Date(s).getMonth() + 1);
    const campaignDays = p.campaign?.starts_at && end('campaign') ? diff(p.campaign.starts_at, end('campaign')) + 1 : null;
    return {
        election_period: ok(
            months(p.election_period?.starts_at) && (!p.election_period?.ends_at || months(p.election_period.ends_at)),
            'April–May',
            'The election period must fall within April–May.',
            'election_period',
        ),
        filing: ok(
            !!end('filing') && !!p.campaign?.starts_at && day(end('filing')) < day(p.campaign.starts_at),
            'ends before campaign',
            'Filing must end before the campaign starts.',
            'filing',
        ),
        screening: { status: 'info', label: 'Set by ELECOM', reason: null, rule: props.refs.screening },
        campaign: {
            ...ok(
                campaignDays !== null && campaignDays >= 1 && campaignDays <= R.campaign_max_days,
                `max ${R.campaign_max_days}`,
                `The campaign runs ${campaignDays} days; the most allowed is ${R.campaign_max_days}.`,
                'campaign',
            ),
            days: campaignDays,
        },
        voter_list_freeze: ok(
            !!p.voter_list_freeze?.starts_at &&
                !!p.voting?.starts_at &&
                diff(p.voter_list_freeze.starts_at, p.voting.starts_at) >= R.freeze_days_before_voting,
            `${R.freeze_days_before_voting} days before`,
            `Freeze the list at least ${R.freeze_days_before_voting} days before voting.`,
            'voter_list_freeze',
        ),
        miting_de_avance: ok(
            !!p.miting_de_avance?.starts_at &&
                !!p.voting?.starts_at &&
                diff(p.miting_de_avance.starts_at, p.voting.starts_at) >= R.miting_min_days_before,
            `${R.miting_min_days_before}+ days before`,
            `Hold it at least ${R.miting_min_days_before} days before voting.`,
            'miting_de_avance',
        ),
        voting: { status: null, label: null, reason: null, rule: null },
        proclamation: ok(
            !!end('voting') &&
                !!end('proclamation') &&
                diff(end('voting'), end('proclamation')) >= 0 &&
                diff(end('voting'), end('proclamation')) <= R.proclamation_max_days,
            `${R.proclamation_max_days}th day`,
            `Proclaim within ${R.proclamation_max_days} days after voting.`,
            'proclamation',
        ),
        complaints: { status: 'info', label: `${R.complaint_hours} h after results`, reason: null, rule: props.refs.complaints },
    };
});
const failures = computed(() =>
    Object.entries(live.value)
        .filter(([, c]) => c.status === 'fail')
        .map(([k]) => k),
);
const canOverride = computed(() => can('calendar.override'));
const save = () => form.put('/admin/calendar', { preserveScroll: true });
const name = computed(() => shared.value.adminElection?.name);
</script>

<template>
    <Head title="Election calendar" />
    <PageHeader :title="`Election calendar · ${name}`" :crumbs="[{ label: 'Info' }, { label: 'Election calendar' }]">
        <template #actions
            ><button
                class="btn-primary"
                :disabled="form.processing || (failures.length > 0 && (!canOverride || form.override_reason.trim().length < 5))"
                @click="save"
            >
                Save
            </button></template
        >
    </PageHeader>
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th class="w-[24%]">Phase</th>
                    <th>Dates</th>
                    <th class="w-[30%]">Code check</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="r in rows" :key="r.key" :class="live[r.key]?.status === 'fail' && 'bg-bad-bg/40'">
                    <td class="text-ink font-medium">{{ r.label }}</td>
                    <td>
                        <div class="flex flex-wrap items-center gap-2">
                            <input
                                v-model="form.phases[r.key].starts_at"
                                type="datetime-local"
                                class="input h-10 w-auto text-sm"
                                :aria-label="`${r.label} start`"
                            />
                            <template v-if="!single.includes(r.key)">
                                <span class="text-ink-3">–</span>
                                <input
                                    v-model="form.phases[r.key].ends_at"
                                    type="datetime-local"
                                    class="input h-10 w-auto text-sm"
                                    :aria-label="`${r.label} end`"
                                />
                            </template>
                            <span v-if="r.key === 'campaign' && live.campaign.days" class="num text-ink-3 text-sm"
                                >{{ live.campaign.days }} days</span
                            >
                        </div>
                    </td>
                    <td>
                        <div class="flex flex-wrap items-center gap-2">
                            <Check v-if="live[r.key]?.status === 'ok'" class="text-ok-dot size-4" aria-label="Passes" />
                            <X v-if="live[r.key]?.status === 'fail'" class="text-bad-dot size-4" aria-label="Fails" />
                            <span v-if="live[r.key]?.label" :class="live[r.key]?.status === 'fail' ? 'text-bad-fg' : 'text-ink-2'">{{
                                live[r.key].label
                            }}</span>
                            <span v-if="!live[r.key]?.label && !live[r.key]?.rule" class="text-ink-3">—</span>
                            <span v-if="live[r.key]?.rule" class="mono border-line-strong rounded border px-1.5 text-[12px]">{{
                                live[r.key].rule
                            }}</span>
                        </div>
                        <p v-if="live[r.key]?.reason" class="text-bad-fg mt-1 text-[13px]">{{ live[r.key].reason }}</p>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
    <div v-if="failures.length" class="mt-4 max-w-2xl">
        <Callout tone="bad" :title="`${failures.length} Code check${failures.length > 1 ? 's' : ''} failing`">
            <template v-if="canOverride"
                >You can save anyway as Chief Commissioner. Give the reason (e.g. the ELECOM resolution); it goes to the audit log.</template
            >
            <template v-else>Save is blocked. Fix the dates, or ask the Chief Commissioner to override.</template>
        </Callout>
        <div v-if="canOverride" class="mt-3">
            <label class="label" for="ov">Override reason</label><textarea id="ov" v-model="form.override_reason" class="input" rows="2" />
        </div>
    </div>
    <Callout v-if="formErr(form)" tone="bad" class="mt-4">{{ formErr(form) }}</Callout>
    <p class="text-ink-3 mt-3 text-sm">Saving updates the voting window and the voter-list freeze date. Rules can be changed in Settings.</p>
</template>
