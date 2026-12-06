<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtDateTime } from '@/lib/format';
import { Head, router, useForm } from '@inertiajs/vue3';

defineOptions({ layout: AdminLayout });
defineProps<{
    devices: {
        id: string;
        name: string;
        college: string;
        paired_at: string | null;
        last_seen_at: string | null;
        revoked_at: string | null;
        registrar: { full_name: string } | null;
    }[];
    colleges: { code: string; name: string; polling_place: string | null }[];
    pairing: { device: string; url: string } | null;
}>();
const form = useForm({ name: '', college: '' });
const copy = (t: string) => navigator.clipboard?.writeText(t);
</script>

<template>
    <Head title="Kiosk devices" />
    <PageHeader
        title="Kiosk devices"
        description="Only registered devices can open /onsite. Register a device, then open its one-time pairing link on that device."
        :crumbs="[{ label: 'Voting' }, { label: 'Kiosk devices' }]"
    />
    <Callout v-if="pairing" tone="ok" class="mb-4" :title="`Pairing link for ${pairing.device} (shown once)`">
        <p class="mono mt-1 break-all">{{ pairing.url }}</p>
        <button class="btn-secondary btn-sm mt-2" @click="copy(pairing.url)">Copy link</button>
    </Callout>
    <div class="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div class="table-wrap self-start">
            <table class="table">
                <thead>
                    <tr>
                        <th>Device</th>
                        <th>Polling place</th>
                        <th>Last seen</th>
                        <th>Status</th>
                        <th />
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="d in devices" :key="d.id">
                        <td class="text-ink font-medium">
                            {{ d.name }}
                            <p class="text-ink-3 text-[12px] font-normal">by {{ d.registrar?.full_name }}</p>
                        </td>
                        <td>{{ d.college }}</td>
                        <td>{{ fmtDateTime(d.last_seen_at) }}</td>
                        <td>
                            <StatusPill
                                :tone="d.revoked_at ? 'bad' : d.paired_at ? 'ok' : 'info'"
                                :label="d.revoked_at ? 'Revoked' : d.paired_at ? 'Paired' : 'Waiting to pair'"
                            />
                        </td>
                        <td class="text-right">
                            <button
                                v-if="!d.revoked_at"
                                class="btn-ghost btn-sm text-bad-fg"
                                @click="router.post(`/admin/kiosks/${d.id}/revoke`, {}, { preserveScroll: true })"
                            >
                                Revoke
                            </button>
                        </td>
                    </tr>
                </tbody>
            </table>
            <EmptyState v-if="!devices.length" title="No kiosks yet" text="Register each shared polling-place device." />
        </div>
        <form class="card card-pad space-y-4 self-start" @submit.prevent="form.post('/admin/kiosks', { onSuccess: () => form.reset() })">
            <h2 class="font-semibold">Register a device</h2>
            <div>
                <label class="label" for="kn">Name</label><input id="kn" v-model="form.name" class="input" placeholder="CISC Kiosk 1" required />
            </div>
            <div>
                <label class="label" for="kc">Polling place</label
                ><select id="kc" v-model="form.college" class="input" required>
                    <option value="" disabled>Choose…</option>
                    <option v-for="c in colleges" :key="c.code" :value="c.code">{{ c.code }} · {{ c.polling_place ?? c.name }}</option>
                </select>
            </div>
            <button class="btn-primary w-full" :disabled="form.processing">Register and get link</button>
        </form>
    </div>
</template>
