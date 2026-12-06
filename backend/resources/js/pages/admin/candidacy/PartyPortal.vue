<script setup lang="ts">
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import { candidateTone } from '@/components/ehalalan/status';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';

defineOptions({ layout: AdminLayout });
const props = defineProps<{
    party: { id: string; name: string; acronym: string | null; platform: string | null; logo_url: string | null };
    members: { id: string; full_name: string; position: string; status: string; status_label: string; remarks: string | null }[];
    materials: { id: string; title: string; status: string }[];
}>();
const form = useForm<{ acronym: string; platform: string; logo: File | null }>({
    acronym: props.party.acronym ?? '',
    platform: props.party.platform ?? '',
    logo: null,
});
const mat = useForm<{ title: string; file: File | null }>({ title: '', file: null });
</script>

<template>
    <Head title="Party portal" />
    <PageHeader
        :title="party.name"
        description="Party profile, logo, platform and your members' applications."
        :crumbs="[{ label: 'Candidacy' }, { label: 'Party portal' }]"
    />
    <div class="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <form class="card card-pad space-y-4" @submit.prevent="form.post('/admin/party', { forceFormData: true })">
            <div class="flex items-center gap-3">
                <img v-if="party.logo_url" :src="party.logo_url" alt="Party logo" class="size-14 rounded-lg object-contain" />
                <h2 class="font-semibold">Profile</h2>
            </div>
            <div><label class="label" for="ac">Acronym</label><input id="ac" v-model="form.acronym" class="input" maxlength="20" /></div>
            <div><label class="label" for="pf">Platform</label><textarea id="pf" v-model="form.platform" class="input" rows="6" /></div>
            <div>
                <label class="label" for="lg">Logo</label
                ><input
                    id="lg"
                    type="file"
                    accept=".png,.jpg,.jpeg"
                    class="text-sm"
                    @change="form.logo = ($event.target as HTMLInputElement).files?.[0] ?? null"
                />
            </div>
            <button class="btn-primary" :disabled="form.processing">Save profile</button>
        </form>
        <div class="space-y-5">
            <div class="table-wrap">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Member</th>
                            <th>Position</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="m in members" :key="m.id">
                            <td class="text-ink font-medium">
                                {{ m.full_name }}
                                <p v-if="m.remarks" class="text-ink-3 text-[12px] font-normal">{{ m.remarks }}</p>
                            </td>
                            <td>{{ m.position }}</td>
                            <td><StatusPill :tone="candidateTone[m.status]" :label="m.status_label" /></td>
                        </tr>
                    </tbody>
                </table>
                <p v-if="!members.length" class="text-ink-3 p-5 text-sm">No members have filed yet.</p>
            </div>
            <form
                class="card card-pad space-y-3"
                @submit.prevent="mat.post('/admin/party/materials', { forceFormData: true, onSuccess: () => mat.reset() })"
            >
                <h2 class="font-semibold">Party materials</h2>
                <ul v-if="materials.length" class="text-sm">
                    <li v-for="m in materials" :key="m.id" class="flex justify-between py-1">
                        {{ m.title
                        }}<StatusPill :tone="m.status === 'approved' ? 'ok' : m.status === 'rejected' ? 'bad' : 'info'" :label="m.status" />
                    </li>
                </ul>
                <input v-model="mat.title" class="input" placeholder="Title" aria-label="Material title" />
                <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    class="text-sm"
                    aria-label="Material file"
                    @change="mat.file = ($event.target as HTMLInputElement).files?.[0] ?? null"
                />
                <button class="btn-secondary" :disabled="!mat.file || !mat.title">Upload for approval</button>
            </form>
        </div>
    </div>
</template>
