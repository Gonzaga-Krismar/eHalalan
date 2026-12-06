<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#16623f">
        <meta name="description" content="Official election system of the CMU Supreme Student Council ELECOM.">
        <title inertia>{{ config('app.name', 'CMU eHalalan') }}</title>
        <link rel="icon" href="/icons/logo.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/icons/icon-192.png">
        <link rel="manifest" href="/build/manifest.webmanifest">
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=inter:400,500,600,700|jetbrains-mono:400,500,600&display=swap" rel="stylesheet">
        <script nonce="{{ Vite::cspNonce() }}">
            (function () { try { var a = localStorage.getItem('appearance'); var d = a === 'dark' || ((!a || a === 'system') && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.classList.toggle('dark', d); } catch (e) {} })();
        </script>
        @vite(['resources/js/app.ts'])
        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>
