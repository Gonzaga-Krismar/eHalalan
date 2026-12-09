<?php

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Http\Middleware\EnsureKiosk;
use App\Http\Middleware\EnsurePollingPin;
use App\Http\Middleware\EnsureStaff;
use App\Http\Middleware\EnsureVoter;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\ReadOnlyMode;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Spatie\Permission\Exceptions\UnauthorizedException;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->trustProxies(at: '*');
        $middleware->web(append: [
            SecurityHeaders::class,
            ReadOnlyMode::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
        $middleware->encryptCookies(except: []);
        $middleware->alias([
            'staff' => EnsureStaff::class,
            'voter' => EnsureVoter::class,
            'kiosk' => EnsureKiosk::class,
            'polling.pin' => EnsurePollingPin::class,
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
        ]);
        $middleware->redirectGuestsTo(fn (Request $r) => $r->is('admin', 'admin/*') ? '/admin/login' : '/vote');
        $middleware->redirectUsersTo('/admin');
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $wantsJson = fn (Request $r) => $r->expectsJson() && ! $r->header('X-Inertia');
        $page = fn (Request $r, int $status, string $error, string $message) => Inertia::render('public/ErrorPage', compact('status', 'error', 'message'))
            ->toResponse($r)->setStatusCode($status);

        // Business-rule refusals keep the contract status codes (Table 2.6).
        $exceptions->render(function (DomainError $e, Request $r) use ($wantsJson, $page) {
            if ($wantsJson($r)) {
                return response()->json(['error' => $e->error, 'message' => $e->getMessage()] + $e->extra, $e->status);
            }
            if ($r->isMethod('GET')) {
                return $page($r, $e->status, $e->error, $e->getMessage());
            }

            return back()->with('error', $e->getMessage())->withErrors(['form' => $e->getMessage()]);
        });

        // Role denials are audited (TC-12) and shown as a friendly 403.
        $exceptions->render(function (AuthorizationException|UnauthorizedException $e, Request $r) use ($wantsJson, $page) {
            try {
                Audit::log('Access denied: '.$r->method().' /'.$r->path(), 'auth', null, 'rejected');
            } catch (Throwable) {
            }
            $msg = 'You do not have permission to do this.';

            return $wantsJson($r) ? response()->json(['error' => 'forbidden', 'message' => $msg], 403) : $page($r, 403, 'forbidden', $msg);
        });

        $exceptions->render(function (ThrottleRequestsException $e, Request $r) use ($wantsJson) {
            $retry = (int) ($e->getHeaders()['Retry-After'] ?? 60);
            $msg = "Too many attempts. Please wait {$retry} seconds and try again.";
            if ($wantsJson($r)) {
                return response()->json(['error' => 'rate_limited', 'message' => $msg, 'retry_after' => $retry], 429, $e->getHeaders());
            }

            return back()->with('error', $msg)->withErrors(['form' => $msg]);
        });

        $exceptions->render(function (HttpExceptionInterface $e, Request $r) use ($wantsJson, $page) {
            $status = $e->getStatusCode();
            if (! in_array($status, [403, 404, 503], true) || $wantsJson($r) || ! $r->isMethod('GET')) {
                return null;
            }

            return $page($r, $status, (string) $status, match ($status) {
                403 => 'You do not have permission to open this page.',
                404 => 'We could not find that page.',
                default => 'eHALALAN is briefly unavailable. Please try again soon.',
            });
        });
    })->create();
