<script setup lang="ts">
import Callout from '@/components/ehalalan/Callout.vue';
import PageHeader from '@/components/ehalalan/PageHeader.vue';
import AdminLayout from '@/layouts/AdminLayout.vue';
import { formErr } from '@/lib/errors';
import { toLocalInput } from '@/lib/format';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Bold, Heading3, Italic, Link2, List } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

defineOptions({ layout: AdminLayout });
const props = defineProps<{
    item: null | {
        id: string;
        title: string;
        type: string;
        status: string;
        body: string | null;
        publish_at: string | null;
        meeting_at: string | null;
        attachment_name: string | null;
    };
    types: Record<string, string>;
}>();
const form = useForm<{ type: string; title: string; body: string; status: string; publish_at: string; meeting_at: string; attachment: File | null }>({
    type: props.item?.type ?? 'announcement',
    title: props.item?.title ?? '',
    body: props.item?.body ?? '',
    status: props.item?.status ?? 'draft',
    publish_at: toLocalInput(props.item?.publish_at),
    meeting_at: toLocalInput(props.item?.meeting_at),
    attachment: null,
});
const editor = ref<HTMLDivElement | null>(null);
onMounted(() => editor.value && (editor.value.innerHTML = form.body));
const sync = () => (form.body = editor.value?.innerHTML ?? '');
// Basic rich text: headings, bold, italic, lists and links only.
const cmd = (c: string, v?: string) => {
    document.execCommand(c, false, v);
    sync();
};
const addLink = () => {
    const url = prompt('Link address (https://…)');
    if (url && /^https?:\/\//.test(url)) cmd('createLink', url);
};
const noticeDays = computed(() => {
    if (form.type !== 'meeting_notice' || !form.meeting_at) return null;
    const from = form.status === 'scheduled' && form.publish_at ? new Date(form.publish_at) : new Date();
    const d = (new Date(form.meeting_at).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / 86400000;
    return Math.round(d);
});
const save = (status?: string) => {
    if (status) form.status = status;
    sync();
    form.post(props.item ? `/admin/announcements/${props.item.id}` : '/admin/announcements', { forceFormData: true });
};
</script>

<template>
    <Head :title="item ? 'Edit post' : 'New post'" />
    <PageHeader
        :title="item ? 'Edit post' : 'New post'"
        :crumbs="[{ label: 'Info' }, { label: 'Announcements', href: '/admin/announcements' }, { label: item ? 'Edit' : 'New' }]"
    />
    <form class="grid gap-5 xl:grid-cols-[1fr_340px]" @submit.prevent="save()">
        <div class="card card-pad space-y-4">
            <div>
                <label class="label" for="t">Title</label><input id="t" v-model="form.title" class="input text-lg" required maxlength="190" />
                <p v-if="form.errors.title" class="error-text">{{ form.errors.title }}</p>
            </div>
            <div>
                <span class="label" id="body-label">Body</span>
                <div class="border-line-strong bg-surface-2 flex gap-1 rounded-t-lg border border-b-0 p-1" role="toolbar" aria-label="Formatting">
                    <button type="button" class="btn-ghost btn-sm" aria-label="Heading" @click="cmd('formatBlock', 'h3')">
                        <Heading3 class="size-4" />
                    </button>
                    <button type="button" class="btn-ghost btn-sm" aria-label="Bold" @click="cmd('bold')"><Bold class="size-4" /></button>
                    <button type="button" class="btn-ghost btn-sm" aria-label="Italic" @click="cmd('italic')"><Italic class="size-4" /></button>
                    <button type="button" class="btn-ghost btn-sm" aria-label="Bulleted list" @click="cmd('insertUnorderedList')">
                        <List class="size-4" />
                    </button>
                    <button type="button" class="btn-ghost btn-sm" aria-label="Link" @click="addLink"><Link2 class="size-4" /></button>
                </div>
                <div
                    ref="editor"
                    contenteditable="true"
                    role="textbox"
                    aria-multiline="true"
                    aria-labelledby="body-label"
                    class="editor border-line-strong bg-surface text-ink focus:border-brand-600 min-h-64 rounded-b-lg border p-4 focus:outline-none"
                    @input="sync"
                />
            </div>
            <div>
                <label class="label" for="att">Attachment (PDF)</label
                ><input
                    id="att"
                    type="file"
                    accept="application/pdf"
                    class="text-sm"
                    @change="form.attachment = ($event.target as HTMLInputElement).files?.[0] ?? null"
                />
                <p v-if="item?.attachment_name" class="hint">Current: {{ item.attachment_name }}</p>
                <p v-if="form.errors.attachment" class="error-text">{{ form.errors.attachment }}</p>
            </div>
        </div>
        <aside class="space-y-4 self-start">
            <div class="card card-pad space-y-4">
                <div>
                    <label class="label" for="ty">Type</label
                    ><select id="ty" v-model="form.type" class="input">
                        <option v-for="(l, k) in types" :key="k" :value="k">{{ l }}</option>
                    </select>
                </div>
                <div v-if="form.type === 'meeting_notice'">
                    <label class="label" for="ma">Meeting date and time</label
                    ><input id="ma" v-model="form.meeting_at" type="datetime-local" class="input" required />
                </div>
                <Callout v-if="noticeDays !== null" :tone="noticeDays >= 3 ? 'ok' : 'warn'">{{
                    noticeDays >= 3
                        ? `3-day notice met (${noticeDays} days before the meeting)`
                        : `Only ${Math.max(0, noticeDays)} days before the meeting. Meeting notices need 3 days.`
                }}</Callout>
                <fieldset>
                    <legend class="label">Publishing</legend>
                    <div class="space-y-2 text-sm">
                        <label class="flex items-center gap-2"
                            ><input v-model="form.status" type="radio" value="draft" class="accent-brand-700" />Save as draft</label
                        >
                        <label class="flex items-center gap-2"
                            ><input v-model="form.status" type="radio" value="scheduled" class="accent-brand-700" />Schedule</label
                        >
                        <input
                            v-if="form.status === 'scheduled'"
                            v-model="form.publish_at"
                            type="datetime-local"
                            class="input"
                            aria-label="Publish at"
                            required
                        />
                        <label class="flex items-center gap-2"
                            ><input v-model="form.status" type="radio" value="published" class="accent-brand-700" />Publish now</label
                        >
                        <label v-if="item" class="flex items-center gap-2"
                            ><input v-model="form.status" type="radio" value="archived" class="accent-brand-700" />Archive</label
                        >
                    </div>
                </fieldset>
                <Callout v-if="formErr(form)" tone="bad">{{ formErr(form) }}</Callout>
                <button class="btn-primary w-full" :disabled="form.processing">
                    {{ form.status === 'published' ? 'Publish' : form.status === 'scheduled' ? 'Schedule' : 'Save' }}
                </button>
                <Link href="/admin/announcements" class="btn-ghost w-full">Cancel</Link>
            </div>
        </aside>
    </form>
</template>

<style scoped>
.editor :deep(h3) {
    font-weight: 600;
    font-size: 1.05rem;
    margin: 0.75rem 0 0.25rem;
}
.editor :deep(ul) {
    list-style: disc;
    padding-left: 1.25rem;
}
.editor :deep(a) {
    color: var(--primary);
    text-decoration: underline;
}
</style>
