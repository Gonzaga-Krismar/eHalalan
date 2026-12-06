import type { SharedProps } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

export function useShared() {
    const page = usePage<SharedProps>();
    const staff = computed(() => page.props.auth?.staff ?? null);
    const can = (perm: string) => !!staff.value?.permissions.includes(perm);
    const hasRole = (role: string) => !!staff.value?.roles.includes(role);
    return { page, props: computed(() => page.props), staff, voter: computed(() => page.props.auth?.voter ?? null), can, hasRole };
}
