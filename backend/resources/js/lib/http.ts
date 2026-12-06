/** JSON POST with Laravel's XSRF cookie. Used where Inertia navigation is not wanted (ballot submission). */
export function xsrf(): string {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
}

export async function postJson<T = unknown>(url: string, body: unknown, signal?: AbortSignal): Promise<{ status: number; data: T }> {
    const res = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-XSRF-TOKEN': xsrf() },
        body: JSON.stringify(body),
        signal,
    });
    let data: unknown = null;
    try {
        data = await res.json();
    } catch {
        data = null;
    }
    return { status: res.status, data: data as T };
}
