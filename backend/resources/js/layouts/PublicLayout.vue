<script setup lang="ts">
import DevCode from '@/components/ehalalan/DevCode.vue';
import Logo from '@/components/ehalalan/Logo.vue';
import Toasts from '@/components/ehalalan/Toasts.vue';
import { useShared } from '@/composables/useShared';
import { Link, usePage } from '@inertiajs/vue3';
import { BarChart3, Home, Users, Vote, WifiOff } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const { props, voter } = useShared();
const page = usePage();
const path = computed(() => page.url.split('?')[0]);
const is = (p: string) => (p === '/' ? path.value === '/' : path.value.startsWith(p));
const offline = ref(false);
const update = () => (offline.value = !navigator.onLine);
onMounted(() => {
    update();
    addEventListener('online', update);
    addEventListener('offline', update);
});
onBeforeUnmount(() => {
    removeEventListener('online', update);
    removeEventListener('offline', update);
});
const nav = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/candidates', label: 'Candidates', icon: Users },
    { href: '/vote', label: 'Vote', icon: Vote },
    { href: '/results', label: 'Results', icon: BarChart3 },
    { href: '/live-tally', label: 'Live tally', icon: BarChart3 },
];
</script>

<template>
    <div class="bg-canvas min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <a
            href="#main"
            class="focus:bg-surface sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:px-3 focus:py-2"
            >Skip to content</a
        >
        <div v-if="props.election?.is_mock" class="bg-gold-100 text-gold-700 px-4 py-1 text-center text-[12px] font-medium">
            Mock election · synthetic data
        </div>
        <header class="border-line bg-surface/95 sticky top-0 z-30 border-b backdrop-blur">
            <div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 md:h-16">
                <Link href="/" aria-label="eHALALAN home"><Logo /></Link>
                <nav class="hidden items-center gap-1 md:flex" aria-label="Main">
                    <Link
                        v-for="n in [
                            { href: '/', label: 'Home' },
                            { href: '/candidates', label: 'Candidates' },
                            { href: '/announcements', label: 'Announcements' },
                            { href: '/calendar', label: 'Calendar' },
                            { href: '/results', label: 'Results' },
                            { href: '/live-tally', label: 'Live tally' },
                        ]"
                        :key="n.href"
                        :href="n.href"
                        class="rounded-lg px-3 py-2 text-sm font-medium"
                        :class="is(n.href) ? 'bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-ink-2 hover:bg-mute-bg'"
                        :aria-current="is(n.href) ? 'page' : undefined"
                        >{{ n.label }}</Link
                    >
                </nav>
                <div class="flex items-center gap-2">
                    <Link v-if="voter" href="/me" class="btn-ghost btn-sm hidden sm:inline-flex">My account</Link>
                    <Link v-else href="/activate" class="btn-ghost btn-sm hidden sm:inline-flex">Activate account</Link>
                    <Link href="/vote" class="btn-primary btn-sm">Vote</Link>
                </div>
            </div>
        </header>
        <div v-if="offline" class="bg-warn-bg text-warn-fg flex items-center justify-center gap-2 px-4 py-2 text-sm" role="status">
            <WifiOff class="size-4" /> You are offline. Saved public pages still work; voting needs a connection.
        </div>
        <main id="main" class="mx-auto w-full max-w-6xl px-4 py-5 md:py-8">
            <DevCode />
            <slot />
        </main>
        <footer class="border-line text-ink-3 mx-auto hidden max-w-6xl border-t px-4 py-8 text-sm md:block">
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Logo :size="24" />
                    <p class="mt-2">Political and Electoral Committee (ELECOM), CMU Supreme Student Council.</p>
                </div>
                <nav class="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
                    <Link href="/election-code" class="hover:text-ink">Election Code</Link>
                    <Link href="/documents" class="hover:text-ink">Documents</Link>
                    <Link href="/parties" class="hover:text-ink">Parties</Link>
                    <Link href="/receipt" class="hover:text-ink">Check my receipt</Link>
                    <Link href="/privacy" class="hover:text-ink">Privacy notice</Link>
                    <Link href="/admin/login" class="hover:text-ink">Staff sign-in</Link>
                </nav>
            </div>
        </footer>
        <nav class="border-line bg-surface fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
            <ul class="grid grid-cols-5">
                <li v-for="n in nav" :key="n.href">
                    <Link
                        :href="n.href"
                        class="flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-medium"
                        :class="is(n.href) ? 'text-brand-700 dark:text-brand-300' : 'text-ink-3'"
                        :aria-current="is(n.href) ? 'page' : undefined"
                    >
                        <component :is="n.icon" class="size-6" :stroke-width="is(n.href) ? 2.25 : 1.75" aria-hidden="true" />{{ n.label }}
                    </Link>
                </li>
            </ul>
        </nav>
        <Toasts />
    </div>
</template>
