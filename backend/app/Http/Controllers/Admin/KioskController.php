<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\KioskDevice;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

/** Registers shared devices as polling-place kiosks (signed device token). */
class KioskController extends Controller
{
    public function index()
    {
        return Inertia::render('admin/voting/Kiosks', [
            'devices' => KioskDevice::query()->with('registrar:id,full_name')->latest()->get(),
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name', 'polling_place']),
            'pairing' => session('pairing'),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:80'], 'college' => ['required', 'exists:colleges,code']]);
        $token = Str::random(48);
        $device = KioskDevice::query()->create($data + ['token_hash' => hash('sha256', $token), 'registered_by' => $request->user()->id]);
        Audit::log("Registered kiosk device {$device->name} for {$device->college}", 'voting', $device);

        // The pairing link is shown once. Open it on the kiosk device to authorize it.
        return back()->with('pairing', ['device' => $device->name, 'url' => url("/onsite/pair/{$token}")]);
    }

    public function revoke(KioskDevice $kiosk)
    {
        $kiosk->update(['revoked_at' => now()]);
        Audit::log("Revoked kiosk device {$kiosk->name}", 'voting', $kiosk);

        return back()->with('success', 'Device revoked.');
    }
}
