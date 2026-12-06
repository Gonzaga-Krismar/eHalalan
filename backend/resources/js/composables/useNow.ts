import { onBeforeUnmount, onMounted, ref } from 'vue';

/** A reactive clock for countdowns. */
export function useNow(intervalMs = 1000) {
    const now = ref(Date.now());
    let t: ReturnType<typeof setInterval> | undefined;
    onMounted(() => (t = setInterval(() => (now.value = Date.now()), intervalMs)));
    onBeforeUnmount(() => t && clearInterval(t));
    return now;
}
