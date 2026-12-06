<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import EmptyState from '@/components/ehalalan/EmptyState.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { fmtBytes, fmtDateTime } from '@/lib/format';
import { Head, router } from '@inertiajs/vue3';
import { Download } from 'lucide-vue-next';

defineOptions({ layout: AdminLayout });
defineProps<{ backups: { path: string; name: string; size: number; time: string }[]; dumpPath: string | null }>();
</script>

<template>
    <Head title="Backups" />
    <PageHeader
        title="Backups"
        description="Daily, every 15 minutes while voting is open, and at milestones (import, close of voting, certification)."
        :crumbs="[{ label: 'System' }, { label: 'Backups' }]"
    >
        <template #actions><button class="btn-primary" @click="router.post('/admin/backups')">Back up now</button></template>
    </PageHeader>
    <Callout v-if="!dumpPath" tone="warn" class="mb-4">DB_DUMP_BINARY_PATH is not set. Point it at XAMPP's mysql/bin so mysqldump can run.</Callout>
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    <th>Backup</th>
                    <th>Created</th>
                    <th class="text-right">Size</th>
                    <th />
                </tr>
            </thead>
            <tbody>
                <tr v-for="b in backups" :key="b.path">
                    <td class="mono text-ink">{{ b.name }}</td>
                    <td>{{ fmtDateTime(b.time) }}</td>
                    <td class="num text-right">{{ fmtBytes(b.size) }}</td>
                    <td class="text-right">
                        <a :href="`/admin/backups/download?path=${encodeURIComponent(b.path)}`" class="btn-ghost btn-sm"
                            ><Download class="size-4" />Download</a
                        >
                    </td>
                </tr>
            </tbody>
        </table>
        <EmptyState v-if="!backups.length" title="No backups yet" text="Run one now. A queue worker must be running." />
    </div>
    <p class="text-ink-3 mt-3 text-sm">
        Restore drill: see docs/BACKUP_AND_RECOVERY.md. After any restore, run the canvass reconciliation before reopening.
    </p>
</template>
