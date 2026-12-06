<script setup lang="ts">
import DevCode from '@/components/ehalalan/DevCode.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import { electionTone } from '@/components/ehalalan/status';
import StatusPill from '@/components/ehalalan/StatusPill.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { updateTheme } from '@/composables/useAppearance';
import { useShared } from '@/composables/useShared';
import { Link, router, usePage } from '@inertiajs/vue3';
import {
    BarChart3,
    Building2,
    CalendarDays,
    FileStack,
    LayoutDashboard,
    LogOut,
    Menu,
    Moon,
    ScrollText,
    Settings2,
    ShieldCheck,
    Sun,
    UserCheck,
    Vote,
    X,
} from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const { props, staff, can } = useShared();
const page = usePage();
const path = computed(() => page.url.split('?')[0]);
const election = computed(() => props.value.adminElection);
const drawer = ref(false);
watch(path, () => (drawer.value = false));

type Item = { label: string; href: string; perm: string };
type Module = { label: string; icon: unknown; items: Item[] };
const groups: { label: string; modules: Module[] }[] = [
    {
        label: 'Before voting',
        modules: [
            {
                label: 'Info',
                icon: CalendarDays,
                items: [
                    { label: 'Announcements', href: '/admin/announcements', perm: 'info.manage' },
                    { label: 'Election calendar', href: '/admin/calendar', perm: 'info.manage' },
                    { label: 'Elections and positions', href: '/admin/elections', perm: 'elections.manage' },
                ],
            },
            {
                label: 'Candidacy',
                icon: FileStack,
                items: [
                    { label: 'Screening queue', href: '/admin/candidacy/screening', perm: 'candidacy.screen' },
                    { label: 'Materials and photos', href: '/admin/candidacy/materials', perm: 'candidacy.materials' },
                    { label: 'Parties', href: '/admin/parties', perm: 'candidacy.materials' },
                    { label: 'Party portal', href: '/admin/party', perm: 'party.manage' },
                ],
            },
            {
                label: 'Voter Registry',
                icon: UserCheck,
                items: [
                    { label: 'Import masterlist', href: '/admin/registry/import', perm: 'registry.import' },
                    { label: 'Activation approvals', href: '/admin/registry/activations', perm: 'registry.activate' },
                    { label: 'List corrections', href: '/admin/registry/corrections', perm: 'registry.corrections' },
                    { label: 'Voter search', href: '/admin/registry/voters', perm: 'registry.view' },
                ],
            },
        ],
    },
    {
        label: 'Voting day',
        modules: [
            {
                label: 'Voting',
                icon: Vote,
                items: [
                    { label: 'Readiness and ballot lock', href: '/admin/voting/readiness', perm: 'voting.view' },
                    { label: 'Polling places', href: '/admin/voting/polling-places', perm: 'polling.manage' },
                    { label: 'On-site check-in', href: '/admin/polling', perm: 'polling.checkin' },
                    { label: 'Voting control', href: '/admin/voting/control', perm: 'voting.control' },
                    { label: 'Kiosk devices', href: '/admin/kiosks', perm: 'admin.kiosks' },
                ],
            },
        ],
    },
    {
        label: 'After voting',
        modules: [
            {
                label: 'Tally',
                icon: BarChart3,
                items: [
                    { label: 'Turnout monitor', href: '/admin/tally/turnout', perm: 'tally.view' },
                    { label: 'Canvass report', href: '/admin/tally/canvass', perm: 'tally.canvass' },
                    { label: 'Paper tallies', href: '/admin/tally/paper', perm: 'tally.paper' },
                ],
            },
            {
                label: 'Records',
                icon: ScrollText,
                items: [
                    { label: 'Audit log', href: '/admin/audit-logs', perm: 'records.audit' },
                    { label: 'Complaints and motions', href: '/admin/records/cases', perm: 'records.cases' },
                    { label: 'Technical incidents', href: '/admin/records/incidents', perm: 'records.cases' },
                    { label: 'Archive and handover', href: '/admin/records/archive', perm: 'records.archive' },
                ],
            },
        ],
    },
    {
        label: 'System',
        modules: [
            {
                label: 'Administration',
                icon: Settings2,
                items: [
                    { label: 'Users and roles', href: '/admin/users', perm: 'admin.users' },
                    { label: 'Settings', href: '/admin/settings', perm: 'admin.settings' },
                    { label: 'Backups', href: '/admin/backups', perm: 'admin.backups' },
                ],
            },
        ],
    },
];

const visible = computed(() =>
    groups
        .map((g) => ({
            ...g,
            modules: g.modules
                .map((m) => {
                    const items = m.items.filter((i) => can(i.perm));
                    if (m.label === 'Voting' && can('voting.view') && election.value) {
                        items.unshift({
                            label: 'Ballot preview',
                            href: `/admin/elections/${election.value.id}/preview`,
                            perm: 'voting.view',
                        });
                    }

                    return { ...m, items };
                })
                .filter((m) => m.items.length),
        }))
        .filter((g) => g.modules.length),
);
const isActive = (href: string) => path.value === href || path.value.startsWith(href + '/');
const moduleActive = (m: Module) => m.items.some((i) => isActive(i.href));

const switchElection = (e: Event) =>
    router.post('/admin/election/switch', { election_id: (e.target as HTMLSelectElement).value }, { preserveScroll: true });
const dark = ref(document.documentElement.classList.contains('dark'));
const toggleTheme = () => {
    dark.value = !dark.value;
    localStorage.setItem('appearance', dark.value ? 'dark' : 'light');
    updateTheme(dark.value ? 'dark' : 'light');
};
</script>

<template>
    <div class="bg-canvas min-h-dvh lg:grid lg:grid-cols-[272px_1fr]">
        <a
            href="#main"
            class="focus:bg-surface sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:px-3 focus:py-2"
            >Skip to content</a
        >

        <!-- Sidebar (drawer on small screens) -->
        <div v-if="drawer" class="fixed inset-0 z-40 bg-black/40 lg:hidden" aria-hidden="true" @click="drawer = false" />
        <aside
            class="border-line bg-surface fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0"
            :class="drawer ? 'translate-x-0' : '-translate-x-full'"
            aria-label="Console navigation"
        >
            <div class="border-line flex h-16 items-center justify-between border-b px-5">
                <Link href="/admin" aria-label="Console home"><Logo /></Link>
                <button
                    class="text-ink-3 hover:bg-mute-bg grid size-9 place-items-center rounded-lg lg:hidden"
                    aria-label="Close menu"
                    @click="drawer = false"
                >
                    <X class="size-5" />
                </button>
            </div>
            <nav class="flex-1 overflow-y-auto px-3 py-4">
                <Link
                    href="/admin"
                    class="mb-3 flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] font-medium"
                    :class="path === '/admin' ? 'bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-ink-2 hover:bg-mute-bg'"
                >
                    <LayoutDashboard class="size-[18px]" aria-hidden="true" />Overview
                </Link>
                <div v-for="g in visible" :key="g.label" class="mb-4">
                    <p class="text-ink-3 px-3 pb-1.5 text-[13px] font-medium">{{ g.label }}</p>
                    <div v-for="m in g.modules" :key="m.label">
                        <Link
                            :href="m.items[0].href"
                            class="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] font-medium"
                            :class="
                                moduleActive(m) ? 'bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-ink-2 hover:bg-mute-bg'
                            "
                        >
                            <component :is="m.icon" class="size-[18px]" aria-hidden="true" />{{ m.label }}
                        </Link>
                        <ul v-if="moduleActive(m) && m.items.length > 1" class="border-line mt-0.5 mb-1 ml-[22px] border-l pl-3">
                            <li v-for="i in m.items" :key="i.href">
                                <Link
                                    :href="i.href"
                                    class="block rounded-md px-2.5 py-1.5 text-sm"
                                    :class="isActive(i.href) ? 'text-brand-800 dark:text-brand-200 font-semibold' : 'text-ink-3 hover:text-ink'"
                                    :aria-current="isActive(i.href) ? 'page' : undefined"
                                    >{{ i.label }}</Link
                                >
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>
            <div class="border-line border-t p-3">
                <div class="flex items-center gap-3 rounded-lg px-2 py-2">
                    <div
                        class="bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100 grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold"
                    >
                        {{ staff?.full_name?.[0] }}
                    </div>
                    <div class="min-w-0 flex-1">
                        <p class="text-ink truncate text-sm font-medium">{{ staff?.full_name }}</p>
                        <p class="text-ink-3 truncate text-[12px]">{{ staff?.title }}</p>
                    </div>
                </div>
                <div class="mt-1 grid grid-cols-3 gap-1">
                    <Link href="/admin/account" class="btn-ghost btn-sm" aria-label="Account"><ShieldCheck class="size-4" /></Link>
                    <button class="btn-ghost btn-sm" :aria-label="dark ? 'Light mode' : 'Dark mode'" @click="toggleTheme">
                        <Sun v-if="dark" class="size-4" /><Moon v-else class="size-4" />
                    </button>
                    <Link href="/admin/logout" method="post" as="button" class="btn-ghost btn-sm" aria-label="Sign out"
                        ><LogOut class="size-4"
                    /></Link>
                </div>
            </div>
        </aside>

        <div class="min-w-0">
            <div class="border-line bg-surface/95 sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
                <button
                    class="text-ink-2 hover:bg-mute-bg grid size-10 place-items-center rounded-lg lg:hidden"
                    aria-label="Open menu"
                    @click="drawer = true"
                >
                    <Menu class="size-5" />
                </button>
                <div v-if="election" class="flex min-w-0 items-center gap-2.5">
                    <Building2 class="text-ink-3 hidden size-4 sm:block" aria-hidden="true" />
                    <label for="election-switch" class="sr-only">Election</label>
                    <select
                        id="election-switch"
                        :value="election.id"
                        class="input h-10 w-auto max-w-[220px] min-w-0 py-0 text-sm font-medium"
                        @change="switchElection"
                    >
                        <option v-for="e in props.elections" :key="e.id" :value="e.id">{{ e.name }}{{ e.is_mock ? ' (mock)' : '' }}</option>
                    </select>
                    <StatusPill :tone="electionTone[election.status]" :label="election.status_label" class="hidden sm:inline-flex" />
                    <span v-if="election.phase" class="text-ink-3 hidden text-sm xl:inline">· {{ election.phase.label }}</span>
                </div>
                <div class="ml-auto flex items-center gap-2">
                    <StatusPill v-if="props.readOnly" tone="warn" label="Read-only mode" />
                    <Link href="/" class="btn-ghost btn-sm hidden md:inline-flex">Public site</Link>
                </div>
            </div>
            <main id="main" class="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
                <DevCode />
                <slot />
            </main>
        </div>
        <Toasts />
    </div>
</template>
