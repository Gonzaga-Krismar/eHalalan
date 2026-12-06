import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import laravel from 'laravel-vite-plugin';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Never cache anything personal or voting-related. Only static assets and public pages.
const PRIVATE = /^\/(vote|ballot|login|onsite|admin|me|candidacy|activate|voter|polling|receipt|complaints|health|up)(\/|$)/;

export default defineConfig({
    plugins: [
        laravel({ input: ['resources/js/app.ts'], refresh: true }),
        vue({ template: { transformAssetUrls: { base: null, includeAbsolute: false } } }),
        tailwindcss(),
        VitePWA({
            registerType: 'autoUpdate',
            injectRegister: null, // registered in app.ts from /sw.js (served at the site root)
            outDir: 'public/build',
            buildBase: '/build/',
            scope: '/',
            base: '/',
            includeAssets: ['icons/*.png', 'icons/*.svg'],
            manifest: {
                name: 'CMU eHalalan',
                short_name: 'eHalalan',
                description: 'Official election system of the CMU Supreme Student Council ELECOM.',
                theme_color: '#16623f',
                background_color: '#f4f5f7',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                globPatterns: ['**/*.{js,css,woff2,svg,png}'],
                inlineWorkboxRuntime: true,
                navigateFallback: null,
                cleanupOutdatedCaches: true,
                runtimeCaching: [
                    {
                        // Public pages only, and never Inertia JSON or anything private.
                        urlPattern: ({ request, url, sameOrigin }) =>
                            sameOrigin && request.method === 'GET' && request.mode === 'navigate' && !PRIVATE.test(url.pathname) && !request.headers.get('X-Inertia'),
                        handler: 'NetworkFirst',
                        options: { cacheName: 'public-pages', networkTimeoutSeconds: 4, expiration: { maxEntries: 40, maxAgeSeconds: 86400 } },
                    },
                    {
                        urlPattern: ({ url }) => url.origin === 'https://fonts.bunny.net',
                        handler: 'StaleWhileRevalidate',
                        options: { cacheName: 'fonts' },
                    },
                ],
            },
        }),
    ],
    resolve: { alias: { '@': path.resolve(__dirname, './resources/js') } },
});
