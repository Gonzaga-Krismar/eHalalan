<?php

namespace App\Http\Middleware;

use App\Models\Election;
use App\Models\Setting;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        $staff = Auth::guard('web')->user();
        $voter = Auth::guard('voter')->user();

        return [
            ...parent::share($request),
            'appName' => config('app.name'),
            'auth' => [
                'staff' => $staff && $request->session()->get('staff_2fa_passed') ? [
                    'id' => $staff->id,
                    'full_name' => $staff->full_name,
                    'email' => $staff->email,
                    'title' => $staff->auditLabel(),
                    'college' => $staff->college,
                    'roles' => $staff->getRoleNames(),
                    'permissions' => $staff->getAllPermissions()->pluck('name'),
                ] : null,
                'voter' => $voter ? [
                    'student_id' => $voter->student_id,
                    'full_name' => $voter->full_name,
                    'college' => $voter->college,
                    'activation' => $voter->activationStatus(),
                    'kiosk' => (bool) $request->session()->get('kiosk_voter'),
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'dev_code' => fn () => config('ehalalan.dev_show_codes') ? $request->session()->get('dev_code') : null,
            ],
            'election' => fn () => Context::summary(Election::current()),
            'adminElection' => fn () => $staff && $request->is('admin*') ? Context::summary(Context::adminElection()) : null,
            'elections' => fn () => $staff && $request->is('admin*') ? Election::query()->orderByDesc('start_at')->get(['id', 'name', 'status', 'is_mock']) : [],
            'readOnly' => fn () => (bool) Setting::get('read_only', false),
        ];
    }
}
